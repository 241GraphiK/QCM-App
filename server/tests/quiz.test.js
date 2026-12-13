const test = require("node:test");
const assert = require("node:assert/strict");
const { validateSubmission, calculateScore } = require("../lib/quiz");

const validSubmission = {
  username: "Candidat",
  answers: Array(40).fill(0),
  module: "questions_module1.json",
  duration: 120,
  attemptId: "123e4567-e89b-42d3-a456-426614174000"
};

test("accepts a valid submission", () => {
  assert.equal(validateSubmission(validSubmission), true);
});

test("rejects a submission with an invalid answer index", () => {
  const submission = { ...validSubmission, answers: [...validSubmission.answers] };
  submission.answers[5] = 4;
  assert.equal(validateSubmission(submission), false);
});

test("rejects an unknown module", () => {
  assert.equal(validateSubmission({ ...validSubmission, module: "unknown.json" }), false);
});

test("rejects a missing or malformed attempt identifier", () => {
  assert.equal(validateSubmission({ ...validSubmission, attemptId: "not-a-uuid" }), false);
});

test("calculates half a point per correct answer", () => {
  const answers = Array(40).fill(1);
  const correctAnswers = Array(40).fill(1);
  assert.deepEqual(calculateScore(answers, correctAnswers), {
    correctCount: 40,
    score: 20
  });
});

test("counts unanswered questions as incorrect", () => {
  const answers = Array(40).fill(null);
  const correctAnswers = Array(40).fill(0);
  assert.deepEqual(calculateScore(answers, correctAnswers), {
    correctCount: 0,
    score: 0
  });
});
