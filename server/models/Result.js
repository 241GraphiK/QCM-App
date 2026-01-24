const mongoose = require("mongoose");

const resultSchema = new mongoose.Schema({
  username: { type: String, required: true },
  score: { type: Number, required: true },
  module: { type: String, required: true },   // 🔹 module choisi
  duration: { type: Number, required: true }, // 🔹 durée en secondes
  answers: { type: [Number], default: [] },
}, { timestamps: true });

module.exports = mongoose.model("Result", resultSchema);
