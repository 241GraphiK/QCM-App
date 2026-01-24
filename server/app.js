const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

// Import du modèle Result
const Result = require("./models/Result");

const app = express();
app.use(express.json());

// ✅ Autoriser uniquement ton GitHub Pages
app.use(cors({
  origin: "https://241graphik.github.io"
}));

// Connexion MongoDB Atlas
mongoose.connect(process.env.MONGO_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true
})
  .then(() => console.log("✅ Connecté à MongoDB Atlas"))
  .catch(err => console.error("❌ Erreur MongoDB:", err));

// Route racine
app.get("/", (req, res) => {
  res.send("✅ Backend QCM opérationnel !");
});

// Route POST : enregistrement d’un score
app.post("/api/results", async (req, res) => {
  try {
    console.log("📩 Requête reçue :", req.body); // log pour debug
    const { username, answers, score, module, duration } = req.body;

    if (!username || score === undefined || !module || !duration) {
      return res.status(400).json({ error: "Données invalides" });
    }

    const result = new Result({ username, answers, score, module, duration });
    await result.save();

    console.log("✅ Résultat enregistré :", result);
    res.status(201).json({ message: "Résultat enregistré !", result });
  } catch (err) {
    console.error("❌ Erreur sauvegarde:", err);
    res.status(500).json({ error: err.message });
  }
});

// Route GET : récupération des scores
app.get("/api/results", async (req, res) => {
  try {
    const results = await Result.find().sort({ createdAt: -1 });
    res.json(results);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Démarrage serveur
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🚀 Serveur en écoute sur port ${PORT}`));
