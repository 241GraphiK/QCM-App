let questions = [];
let userAnswers = [];
let username = "";
let timerInterval = null;
let timeLeft = 0;
let totalDurationSeconds = 0;
let deadlineAt = 0;
let quizFile = "";
let attemptId = "";
let quizSessionToken = "";
let submittedDuration = null;
let isStarting = false;
let isSubmitting = false;
let hasSubmitted = false;

const API_BASE_URL = "https://qcm-app-staging.onrender.com";
const API_URL = `${API_BASE_URL}/api/results`;
const SESSION_API_URL = `${API_BASE_URL}/api/quiz-sessions`;

async function startQuiz() {
  if (isStarting || isSubmitting) return;
  isStarting = true;

  try {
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
    deadlineAt = 0;
    attemptId = "";
    quizSessionToken = "";
    submittedDuration = null;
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

    const sessionResponse = await fetch(SESSION_API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username,
        module: quizFile,
        durationMinutes
      })
    });
    const sessionData = await sessionResponse.json().catch(() => ({}));
    if (!sessionResponse.ok || typeof sessionData.token !== "string" ||
        typeof sessionData.attemptId !== "string") {
      throw new Error(sessionData.error || "Impossible de démarrer une session sécurisée.");
    }

    attemptId = sessionData.attemptId;
    quizSessionToken = sessionData.token;
    questions = loadedQuestions;
    document.getElementById("result").textContent = "";
    document.getElementById("start-screen").classList.add("hidden");
    document.getElementById("quiz-container").classList.remove("hidden");
    document.getElementById("submit-section").classList.remove("hidden");

    renderQuiz();
    startTimer();
  } catch (error) {
    alert(error.message || "Impossible de charger correctement le module sélectionné.");
  } finally {
    isStarting = false;
  }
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

function updateTimerDisplay() {
  const remaining = Math.max(0, Math.ceil((deadlineAt - Date.now()) / 1000));
  timeLeft = remaining;
  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  document.getElementById("timer").textContent =
    `⏱️ Temps restant : ${minutes}:${String(seconds).padStart(2, "0")}`;
  return remaining;
}

function startTimer() {
  clearInterval(timerInterval);
  deadlineAt = Date.now() + totalDurationSeconds * 1000;
  updateTimerDisplay();

  timerInterval = setInterval(() => {
    if (updateTimerDisplay() <= 0) {
      clearInterval(timerInterval);
      submitQuiz();
    }
  }, 250);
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
  if (isSubmitting || hasSubmitted || questions.length !== 40 || !attemptId || !quizSessionToken) return;

  isSubmitting = true;
  clearInterval(timerInterval);
  updateTimerDisplay();

  const submitButton = document.querySelector("#submit-section button");
  if (submitButton) submitButton.disabled = true;

  if (userAnswers.length !== 40) {
    userAnswers = questions.map((question, index) => {
      const selected = document.querySelector(`input[name="q${index}"]:checked`);
      return selected ? Number.parseInt(selected.value, 10) : null;
    });
  }

  // Capturer la durée dans tous les cas, même si les réponses ont déjà été collectées.
  submittedDuration = Math.min(
    totalDurationSeconds,
    Math.max(0, totalDurationSeconds - timeLeft)
  );
  document.querySelectorAll("#quiz-container input").forEach((input) => {
    input.disabled = true;
  });

  const elapsedSeconds = submittedDuration;

  try {
    const submission = {
      attemptId,
      username,
      answers: userAnswers,
      module: quizFile,
      duration: elapsedSeconds
    };

    const sendSubmission = () => fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Quiz-Session": quizSessionToken
      },
      body: JSON.stringify(submission)
    });

    let response = await sendSubmission();
    let data = await response.json().catch(() => ({}));

    // Un jeton expiré ou devenu obsolète ne doit pas bloquer le candidat :
    // créer une nouvelle session serveur, conserver les réponses, puis retenter une seule fois.
    if (response.status === 401) {
      const sessionResponse = await fetch(SESSION_API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username,
          module: quizFile,
          durationMinutes: totalDurationSeconds / 60
        })
      });
      const sessionData = await sessionResponse.json().catch(() => ({}));

      if (!sessionResponse.ok ||
          typeof sessionData.token !== "string" ||
          typeof sessionData.attemptId !== "string") {
        throw new Error(sessionData.error || "Impossible de renouveler la session sécurisée.");
      }

      attemptId = sessionData.attemptId;
      quizSessionToken = sessionData.token;
      submission.attemptId = attemptId;

      response = await sendSubmission();
      data = await response.json().catch(() => ({}));
    }

    if (!response.ok) {
      throw new Error(data.error || "L'enregistrement du résultat a échoué.");
    }

    if (
      !Array.isArray(data.correctAnswers) ||
      data.correctAnswers.length !== questions.length ||
      !Number.isFinite(data.score) ||
      data.score < 0 ||
      data.score > 20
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
      `${error.message || "Impossible d'enregistrer le résultat."} Vous pouvez réessayer sans créer un nouveau résultat.`;
    if (submitButton) submitButton.disabled = false;
  } finally {
    isSubmitting = false;
  }
}
