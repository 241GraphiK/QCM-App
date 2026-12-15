const ALLOWED_MODULES = [
  "questions_module1.json",
  "questions_module2.json",
  "questions_module3.json"
];

function validateSubmission({ username, answers, module: moduleName, duration, attemptId }) {
  return (
    typeof username === "string" &&
    username.trim().length >= 1 &&
    username.trim().length <= 40 &&
    ALLOWED_MODULES.includes(moduleName) &&
    Array.isArray(answers) &&
    answers.length === 40 &&
    answers.every((answer) =>
      answer === null ||
      (Number.isInteger(answer) && answer >= 0 && answer <= 3)
    ) &&
    Number.isInteger(duration) &&
    duration >= 0 &&
    duration <= 3600 &&
    typeof attemptId === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(attemptId)
  );
}

function calculateScore(answers, correctAnswers) {
  if (!Array.isArray(answers) || !Array.isArray(correctAnswers) ||
      answers.length !== 40 || correctAnswers.length !== 40) {
    throw new TypeError("Les tableaux de réponses doivent contenir 40 éléments.");
  }

  const correctCount = answers.reduce((total, answer, index) =>
    total + (answer === correctAnswers[index] ? 1 : 0), 0
  );
  return { correctCount, score: correctCount * 0.5 };
}

module.exports = { ALLOWED_MODULES, validateSubmission, calculateScore };
