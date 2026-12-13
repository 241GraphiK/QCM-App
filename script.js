let questions = [];
let userAnswers = [];
let username = "";
let timerInterval = null;
let timeLeft = 0;
let totalDurationSeconds = 0;
let quizFile = "";
let isSubmitting = false;
let hasSubmitted = false;

const API_URL = "https://qcm-app.onrender.com/api/results";

async function startQuiz() {
  if (isSubmitting) return;

  username = document.getElementById("username").value.trim();
  if (!username || username.length > 40) {
    alert("Veuillez saisir un nom de 1 à 40 caractères.");
    return;
  }

  const durationMinutes = Number.parseInt(
    document.getElementById("quiz-duration").value,
    10
  );
  if (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 60) {
    alert("Choisissez une durée comprise entre 1 et 60 minutes.");
    return;
  }

  quizFile = document.getElementById("quiz-select").value;
  totalDurationSeconds = durationMinutes * 60;
  timeLeft = totalDurationSeconds;
  hasSubmitted = false;
  isSubmitting = false;
  userAnswers = [];

  const titles = {
    "questions_module1.json": "QCM - Composantes de l'UC",
    "questions_module2.json": "QCM - Internet et ses services",
    "questions_module3.json": "QCM - Architecture logicielle"
  };

  document.querySelector("h1").textContent =
    titles[quizFile] || "QCM - Choisissez votre module";

  try {
    const response = await fetch(quizFile);
    if (!response.ok) throw new Error("Chargement impossible");
    const loadedQuestions = await response.json();

    if (
      !Array.isArray(loadedQuestions) ||
      loadedQuestions.length !== 40 ||
      !loadedQuestions.every((question) =>
        typeof question.question === "string" &&
        Array.isArray(question.options) &&
        question.options.length === 4 &&
        question.options.every((option) => typeof option === "string")
      )
    ) {
      throw new Error("Format des questions invalide");
    }

    questions = loadedQuestions;
  } catch {
    alert("Impossible de charger correctement le module sélectionné.");
    return;
  }

  document.getElementById("result").textContent = "";
  document.getElementById("start-screen").classList.add("hidden");
  document.getElementById("quiz-container").classList.remove("hidden");
  document.getElementById("submit-section").classList.remove("hidden");

  renderQuiz();
  startTimer();
}

function renderQuiz() {
  const container = document.getElementById("quiz-container");
  container.replaceChildren();

  questions.forEach((question, questionIndex) => {
    const questionBlock = document.createElement("section");
    const title = document.createElement("p");
    title.textContent = `${questionIndex + 1}. ${question.question}`;
    questionBlock.appendChild(title);

    question.options.forEach((option, optionIndex) => {
      const label = document.createElement("label");
      const input = document.createElement("input");
      input.type = "radio";
      input.name = `q${questionIndex}`;
      input.value = String(optionIndex);

      label.appendChild(input);
      label.appendChild(document.createTextNode(` ${option}`));
      questionBlock.appendChild(label);
      questionBlock.appendChild(document.createElement("br"));
    });

    container.appendChild(questionBlock);
  });
}

function startTimer() {
  const timerDisplay = document.getElementById("timer");

  function updateDisplay() {
    const minutes = Math.floor(timeLeft / 60);
    const seconds = timeLeft % 60;
    timerDisplay.textContent =
      `⏱️ Temps restant : ${minutes}:${String(seconds).padStart(2, "0")}`;
  }

  updateDisplay();
  clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    if (timeLeft <= 0) {
      timeLeft = 0;
      updateDisplay();
      clearInterval(timerInterval);
      submitQuiz();
      return;
    }

    timeLeft -= 1;
    updateDisplay();

    if (timeLeft === 0) {
      clearInterval(timerInterval);
      submitQuiz();
    }
  }, 1000);
}

function displayCorrection(correctAnswers) {
  const container = document.getElementById("quiz-container");

  questions.forEach((question, questionIndex) => {
    const selected = userAnswers[questionIndex];
    const questionBlock = container.children[questionIndex];

    questionBlock.querySelectorAll("input").forEach((input, optionIndex) => {
      input.disabled = true;
      const label = input.parentElement;

      if (optionIndex === correctAnswers[questionIndex]) {
        label.style.color = "green";
        label.style.fontWeight = "bold";
      } else if (selected === optionIndex) {
        label.style.color = "red";
      }
    });
  });
}

async function submitQuiz() {
  if (isSubmitting || hasSubmitted || questions.length !== 40) return;

  isSubmitting = true;
  clearInterval(timerInterval);

  const submitButton = document.querySelector("#submit-section button");
  submitButton.disabled = true;

  userAnswers = questions.map((question, index) => {
    const selected = document.querySelector(`input[name="q${index}"]:checked`);
    return selected ? Number.parseInt(selected.value, 10) : null;
  });

  const elapsedSeconds = Math.max(0, totalDurationSeconds - timeLeft);

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username,
        answers: userAnswers,
        module: quizFile,
        duration: elapsedSeconds
      })
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.error || "L'enregistrement du résultat a échoué.");
    }

    if (
      !Array.isArray(data.correctAnswers) ||
      data.correctAnswers.length !== questions.length
    ) {
      throw new Error("La correction reçue du serveur est invalide.");
    }

    hasSubmitted = true;
    displayCorrection(data.correctAnswers);
    document.getElementById("result").textContent =
      `${username}, votre score est : ${data.score}/${data.maxScore}.`;
    document.getElementById("submit-section").classList.add("hidden");
  } catch (error) {
    document.getElementById("result").textContent =
      error.message || "Impossible d'enregistrer le résultat.";
    submitButton.disabled = false;
  } finally {
    isSubmitting = false;
  }
}
