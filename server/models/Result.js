const mongoose = require("mongoose");

const resultSchema = new mongoose.Schema({
  // Identifiant généré par le navigateur et réutilisé lors des nouvelles tentatives réseau.
  attemptId: {
    type: String,
    required: true,
    unique: true,
    sparse: true,
    match: /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
  },
  username: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: 40
  },
  score: {
    type: Number,
    required: true,
    min: 0,
    max: 20
  },
  module: {
    type: String,
    required: true,
    enum: [
      "questions_module1.json",
      "questions_module2.json",
      "questions_module3.json"
    ]
  },
  duration: {
    type: Number,
    required: true,
    min: 0,
    max: 3600
  },
  answers: {
    type: [mongoose.Schema.Types.Mixed],
    required: true,
    validate: {
      validator: (answers) =>
        Array.isArray(answers) &&
        answers.length === 40 &&
        answers.every((answer) =>
          answer === null ||
          (Number.isInteger(answer) && answer >= 0 && answer <= 3)
        ),
      message: "Les réponses doivent contenir 40 choix valides."
    }
  }
}, { timestamps: true });

module.exports = mongoose.model("Result", resultSchema);
