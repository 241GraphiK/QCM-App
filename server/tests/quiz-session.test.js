const test = require("node:test");
const assert = require("node:assert/strict");
const { createQuizSession, verifyQuizSession } = require("../lib/quiz-session");

const secret = "test-only-secret-with-at-least-32-bytes-long";
const input = {
  username: "Candidat",
  module: "questions_module1.json",
  durationMinutes: 20
};

test("creates a signed session and validates its matching submission", () => {
  const session = createQuizSession(input, secret, 1_800_000_000_000);
  const claims = verifyQuizSession(session.token, secret, {
    attemptId: session.attemptId,
    username: "Candidat",
    module: input.module,
    duration: 120
  }, 1_800_000_001_000);
  assert.equal(claims.username, "Candidat");
  assert.equal(claims.durationSeconds, 1200);
});

test("rejects a missing or altered token", () => {
  const session = createQuizSession(input, secret);
  assert.equal(verifyQuizSession("", secret, {}), null);
  assert.equal(verifyQuizSession(session.token + "x", secret, {}), null);
});

test("rejects a token after expiration", () => {
  const now = 1_800_000_000_000;
  const session = createQuizSession(input, secret, now);
  assert.equal(verifyQuizSession(session.token, secret, {
    attemptId: session.attemptId,
    username: "Candidat",
    module: input.module,
    duration: 60
  }, session.expiresAt + 1000), null);
});

test("rejects a submission whose identity, module, or duration differs", () => {
  const session = createQuizSession(input, secret);
  const base = {
    attemptId: session.attemptId,
    username: "Candidat",
    module: input.module,
    duration: 60
  };
  assert.equal(verifyQuizSession(session.token, secret, { ...base, username: "Autre" }), null);
  assert.equal(verifyQuizSession(session.token, secret, { ...base, module: "questions_module2.json" }), null);
  assert.equal(verifyQuizSession(session.token, secret, { ...base, duration: 1201 }), null);
});