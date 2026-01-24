let questions = [];
let userAnswers = [];
let username = "";
let timerInterval;
let timeLeft = 0; // sera défini selon le choix utilisateur
let quizFile = ""; // 🔹 module choisi

// 🚀 Démarrage du quiz
async function startQuiz() {
  username = document.getElementById("username").value;
  if (!username) {
    alert("Veuillez entrer votre nom !");
    return;
  }

  // ⏱️ Récupérer la durée choisie
  const duration = parseInt(document.getElementById("quiz-duration").value);
  if (!duration || duration <= 0) {
    alert("Veuillez entrer une durée valide !");
    return;
  }
  timeLeft = duration * 60; // convertir en secondes

  // 📂 Récupérer le module choisi
  quizFile = document.getElementById("quiz-select").value;

  // 🔹 Mettre à jour le titre <h1> avec le module choisi
  const quizTitle = document.querySelector("h1");
  switch (quizFile) {
    case "questions_module1.json":
      quizTitle.textContent = "QCM - Composantes de l'UC";
      break;
    case "questions_module2.json":
      quizTitle.textContent = "QCM - Internet et ses services";
      break;
    case "questions_module3.json":
      quizTitle.textContent = "QCM - Architecture logicielle";
      break;
    default:
      quizTitle.textContent = "QCM - Choisissez votre module";
  }

  try {
    const res = await fetch(quizFile);
    questions = await res.json();
  } catch (err) {
    alert("Impossible de charger " + quizFile + " !");
    return;
  }

  document.getElementById("start-screen").classList.add("hidden");
  document.getElementById("quiz-container").classList.remove("hidden");
  document.getElementById("submit-section").classList.remove("hidden");

  renderQuiz();
  startTimer(); // ⏱️ Lancer le timer
}

// 🎨 Affichage des questions
function renderQuiz() {
  const container = document.getElementById("quiz-container");
  container.innerHTML = "";

  questions.forEach((q, i) => {
    let html = `<div>
      <p>${i + 1}. ${q.question}</p>`;
    q.options.forEach((opt, j) => {
      html += `<label>
        <input type="radio" name="q${i}" value="${j}">
        ${opt}
      </label><br>`;
    });
    html += "</div>";
    container.innerHTML += html;
  });
}

// ⏱️ Timer
function startTimer() {
  const timerDisplay = document.getElementById("timer");

  timerInterval = setInterval(() => {
    let minutes = Math.floor(timeLeft / 60);
    let seconds = timeLeft % 60;
    timerDisplay.innerText = `⏱️ Temps restant : ${minutes}:${seconds < 10 ? "0" : ""}${seconds}`;

    if (timeLeft <= 0) {
      clearInterval(timerInterval);
      alert("⏳ Temps écoulé ! Le quiz est soumis automatiquement.");
      submitQuiz(); // ✅ Soumettre automatiquement
    }

    timeLeft--;
  }, 1000);
}

// ✅ Soumission du quiz avec correction
async function submitQuiz() {
  clearInterval(timerInterval); // ✅ Arrêter le timer si l’utilisateur soumet avant la fin

  let score = 0;
  userAnswers = [];

  const container = document.getElementById("quiz-container");

  questions.forEach((q, i) => {
    const selected = document.querySelector(`input[name="q${i}"]:checked`);
    let userAnswerIndex = null;

    if (selected) {
      userAnswerIndex = parseInt(selected.value);
      userAnswers.push(userAnswerIndex);
      if (userAnswerIndex === q.answer) {
        score += 0.5; // demi-point par bonne réponse
      }
    } else {
      userAnswers.push(null);
    }

    // ✅ Correction affichée directement
    const questionDiv = container.children[i];
    const options = questionDiv.querySelectorAll("input");

    options.forEach((opt, j) => {
      if (j === q.answer) {
        // bonne réponse en vert
        opt.parentElement.style.color = "green";
        opt.parentElement.style.fontWeight = "bold";
      }
      if (userAnswerIndex === j && userAnswerIndex !== q.answer) {
        // mauvaise réponse en rouge
        opt.parentElement.style.color = "red";
      }
    });
  });

  // Affichage du score
  document.getElementById("result").innerText =
    `${username}, votre score est : ${score}/${questions.length / 2}`;

  // 📤 Envoi vers backend Render
  try {
    console.log("📤 Envoi :", { username, answers: userAnswers, score, module: quizFile, duration: timeLeft });

    const response = await fetch("https://qcm-app.onrender.com/api/results", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ 
        username, 
        answers: userAnswers, 
        score, 
        module: quizFile,   // 🔹 module choisi
        duration: timeLeft  // 🔹 durée restante en secondes
      })
    });

    if (!response.ok) {
      throw new Error("Erreur lors de l'enregistrement du score !");
    }

    const data = await response.json();
    console.log("✅ Réponse serveur :", data);
    alert("Score enregistré avec succès !");
  } catch (err) {
    console.error("❌ Erreur fetch :", err);
    alert("Impossible d'enregistrer le score sur le serveur !");
  }
}
