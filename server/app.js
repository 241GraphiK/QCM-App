const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const { rateLimit, ipKeyGenerator } = require("express-rate-limit");
const net = require("node:net");
const Result = require("./models/Result");
const { ALLOWED_MODULES, validateSubmission, calculateScore } = require("./lib/quiz");
const { createQuizSession, verifyQuizSession } = require("./lib/quiz-session");

const app = express();
const ALLOWED_ORIGINS = [
  "https://241graphik.github.io",
  "http://localhost:5500" // Accès local temporaire pour les tests frontend sur staging.
];

// Render fait transiter les requêtes publiques par Cloudflare.
// On utilise CF-Connecting-IP (adresse client normalisée par Cloudflare),
// sans faire confiance à X-Forwarded-For ni activer trust proxy globalement.
function rateLimitKey(req) {
  const cfClientIp = req.get("CF-Connecting-IP");
  if (typeof cfClientIp === "string" && net.isIP(cfClientIp.trim())) {
    return ipKeyGenerator(cfClientIp.trim());
  }
  // Repli conservateur : req.ip (proxy Render), donc limitation partagée
  // plutôt qu'une confiance accordée à un en-tête absent ou invalide.
  return req.ip;
}

app.disable("x-powered-by");
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-Frame-Options", "DENY");
  next();
});
app.use(cors({
  origin: ALLOWED_ORIGINS,
  methods: ["POST", "OPTIONS"],
  allowedHeaders: ["Content-Type", "X-Quiz-Session"]
}));
app.use(express.json({ limit: "10kb" }));

const sessionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Trop de démarrages de QCM. Réessayez dans quelques minutes." },
  keyGenerator: rateLimitKey,
  validate: { xForwardedForHeader: false }
});
const submissionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Trop de soumissions. Réessayez dans quelques minutes." },
  keyGenerator: rateLimitKey,
  validate: { xForwardedForHeader: false }
});

// Ne pas accepter de requêtes tant que MongoDB n'est pas disponible.
async function startServer() {
  try {
    if (typeof process.env.MONGO_URI !== "string" || !process.env.MONGO_URI.trim()) {
      throw new Error("MONGO_URI manquant.");
    }

    await mongoose.connect(process.env.MONGO_URI);
    console.log("Connecté à MongoDB Atlas");

    app.listen(PORT, () => console.log(`Serveur en écoute sur le port ${PORT}`));
  } catch (error) {
    console.error("Démarrage impossible : connexion MongoDB indisponible.", {
      name: error.name || "Erreur",
      code: error.code || "N/A"
    });
    process.exit(1);
  }
}

function loadAnswerKeys() {
  if (!process.env.ANSWER_KEYS_JSON) return null;

  try {
    const keys = JSON.parse(process.env.ANSWER_KEYS_JSON);
    const valid = ALLOWED_MODULES.every((moduleName) =>
      Array.isArray(keys[moduleName]) &&
      keys[moduleName].length === 40 &&
      keys[moduleName].every((answer) =>
        Number.isInteger(answer) && answer >= 0 && answer <= 3
      )
    );
    return valid ? keys : null;
  } catch {
    return null;
  }
}

function sameAttempt(result, submission) {
  return result.username === submission.username.trim() &&
    result.module === submission.module &&
    result.duration === submission.duration &&
    JSON.stringify(result.answers) === JSON.stringify(submission.answers);
}

function resultPayload(result, correctAnswers, message) {
  return {
    message,
    score: result.score,
    maxScore: 20,
    correctAnswers,
    resultId: result._id
  };
}

app.get("/", (req, res) => {
  res.type("text/plain").send("Backend QCM opérationnel.");
});

// Une session signée lie le candidat, le module et la durée à un attemptId créé côté serveur.
app.post("/api/quiz-sessions", sessionLimiter, (req, res) => {
  const secret = process.env.SESSION_TOKEN_SECRET;
  if (typeof secret !== "string" || Buffer.byteLength(secret, "utf8") < 32) {
    return res.status(503).json({ error: "Le service de session n'est pas encore configuré." });
  }
  if (!loadAnswerKeys()) {
    return res.status(503).json({ error: "Le service de correction n'est pas encore configuré." });
  }

  try {
    const { username, module: moduleName, durationMinutes } = req.body || {};
    const session = createQuizSession({ username, module: moduleName, durationMinutes }, secret);
    return res.status(201).json(session);
  } catch {
    return res.status(400).json({ error: "Paramètres de démarrage invalides." });
  }
});

app.post("/api/results", submissionLimiter, async (req, res) => {
  try {
    const submission = req.body || {};
    const { username, answers, module: moduleName, duration, attemptId } = submission;

    if (!validateSubmission({ ...submission, module: moduleName })) {
      return res.status(400).json({ error: "Données invalides." });
    }

    const claims = verifyQuizSession(
      req.get("X-Quiz-Session"),
      process.env.SESSION_TOKEN_SECRET,
      { attemptId, username: username.trim(), module: moduleName, duration }
    );
    if (!claims) {
      return res.status(401).json({ error: "Session de QCM invalide ou expirée. Redémarrez le QCM." });
    }

    const answerKeys = loadAnswerKeys();
    if (!answerKeys) {
      return res.status(503).json({
        error: "Le service de correction n'est pas encore configuré."
      });
    }

    const existing = await Result.findOne({ attemptId });
    if (existing) {
      if (!sameAttempt(existing, { username, answers, module: moduleName, duration })) {
        return res.status(409).json({
          error: "Cet identifiant de tentative est déjà associé à une autre soumission."
        });
      }
      return res.status(200).json(
        resultPayload(existing, answerKeys[moduleName], "Résultat déjà enregistré.")
      );
    }

    const { score } = calculateScore(answers, answerKeys[moduleName]);
    let result;

    try {
      result = await Result.create({
        attemptId,
        username: username.trim(),
        answers,
        score,
        module: moduleName,
        duration
      });
    } catch (error) {
      if (error && error.code === 11000) {
        result = await Result.findOne({ attemptId });
        if (result && sameAttempt(result, { username, answers, module: moduleName, duration })) {
          return res.status(200).json(
            resultPayload(result, answerKeys[moduleName], "Résultat déjà enregistré.")
          );
        }
        return res.status(409).json({ error: "Cette tentative a déjà été enregistrée." });
      }
      throw error;
    }

    return res.status(201).json(
      resultPayload(result, answerKeys[moduleName], "Résultat enregistré.")
    );
  } catch (error) {
    console.error("Erreur lors de l'enregistrement du résultat :", error.name || "Erreur");
    return res.status(500).json({
      error: "Une erreur interne est survenue. Réessayez plus tard."
    });
  }
});

app.use((err, req, res, next) => {
  if (err && err.type === "entity.too.large") {
    return res.status(413).json({ error: "Requête trop volumineuse." });
  }
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({ error: "Format JSON invalide." });
  }
  return res.status(500).json({ error: "Une erreur interne est survenue." });
});

const PORT = process.env.PORT || 3000;
startServer();
