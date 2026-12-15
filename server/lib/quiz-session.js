const crypto = require("node:crypto");
const { randomUUID } = require("node:crypto");
const { ALLOWED_MODULES } = require("./quiz");

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function sign(value, secret) {
  return crypto.createHmac("sha256", secret).update(value).digest("base64url");
}

function createQuizSession({ username, module: moduleName, durationMinutes }, secret, now = Date.now()) {
  if (typeof secret !== "string" || Buffer.byteLength(secret, "utf8") < 32) {
    throw new Error("SESSION_TOKEN_SECRET doit contenir au moins 32 octets.");
  }
  if (typeof username !== "string" || username.trim().length < 1 || username.trim().length > 40 ||
      !ALLOWED_MODULES.includes(moduleName) ||
      !Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 60) {
    throw new TypeError("Paramètres de session invalides.");
  }

  const expiresAt = Math.floor(now / 1000) + durationMinutes * 60 + 15 * 60;
  const claims = {
    v: 1,
    attemptId: randomUUID(),
    username: username.trim(),
    module: moduleName,
    durationSeconds: durationMinutes * 60,
    exp: expiresAt
  };
  const payload = Buffer.from(JSON.stringify(claims)).toString("base64url");
  return {
    attemptId: claims.attemptId,
    token: payload + "." + sign(payload, secret),
    expiresAt: expiresAt * 1000
  };
}

function verifyQuizSession(token, secret, submission, now = Date.now()) {
  if (typeof secret !== "string" || Buffer.byteLength(secret, "utf8") < 32 ||
      typeof token !== "string" || token.length > 2048) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const expected = Buffer.from(sign(parts[0], secret));
  const supplied = Buffer.from(parts[1]);
  if (expected.length !== supplied.length || !crypto.timingSafeEqual(expected, supplied)) return null;

  try {
    const claims = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    if (claims.v !== 1 || !UUID_V4.test(claims.attemptId) ||
        !ALLOWED_MODULES.includes(claims.module) ||
        typeof claims.username !== "string" ||
        !Number.isInteger(claims.durationSeconds) ||
        claims.durationSeconds < 60 || claims.durationSeconds > 3600 ||
        !Number.isInteger(claims.exp) || claims.exp <= Math.floor(now / 1000)) return null;

    if (!submission || submission.attemptId !== claims.attemptId ||
        submission.username !== claims.username ||
        submission.module !== claims.module ||
        !Number.isInteger(submission.duration) ||
        submission.duration < 0 || submission.duration > claims.durationSeconds) return null;

    return claims;
  } catch {
    return null;
  }
}

module.exports = { createQuizSession, verifyQuizSession };