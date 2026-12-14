const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const Result = require("./models/Result");
const { ALLOWED_MODULES, validateSubmission, calculateScore } = require("./lib/quiz");

const app = express();
const ALLOWED_ORIGINS = [
  "https://241graphik.github.io",
  "http://localhost:5500" // Accès local temporaire pour les tests frontend sur staging.
];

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
  allowedHeaders: ["Content-Type"]
}));
app.use(express.json({ limit: "10kb" }));

mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    console.log("Connecté à MongoDB Atlas");
  })
  .catch((error) => {
    console.error("Erreur MongoDB :", {
      name: error.name,
      code: error.code,
      message: error.message
    });
  });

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

app.post("/api/results", async (req, res) => {
  try {
    const submission = req.body || {};
    const { username, answers, module: moduleName, duration, attemptId } = submission;

    if (!validateSubmission({ ...submission, module: moduleName })) {
      return res.status(400).json({ error: "Données invalides." });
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
      // Une deuxième requête simultanée avec le même identifiant ne crée pas un doublon.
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
  } catch {
    return res.status(500).json({
      error: "Une erreur interne est survenue. Réessayez plus tard."
    });
  }
});

// Aucun endpoint public de consultation des résultats.
// La consultation sera ajoutée avec une authentification administrateur.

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
app.listen(PORT, () => console.log(`Serveur en écoute sur le port ${PORT}`));
