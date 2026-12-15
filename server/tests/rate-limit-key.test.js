const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeRateLimitIp, rateLimitKey } = require("../lib/rate-limit-key");

test("normalizes IPv4 addresses", () => {
  assert.equal(normalizeRateLimitIp("203.0.113.8"), "v4:203.0.113.8");
});

test("groups IPv6 addresses by /56", () => {
  assert.equal(
    normalizeRateLimitIp("2001:db8:abcd:1201::1"),
    normalizeRateLimitIp("2001:db8:abcd:12ff::9")
  );
  assert.notEqual(
    normalizeRateLimitIp("2001:db8:abcd:1201::1"),
    normalizeRateLimitIp("2001:db8:abce:1201::1")
  );
});

test("normalizes IPv4-mapped IPv6 addresses to IPv4", () => {
  assert.equal(normalizeRateLimitIp("::ffff:192.0.2.10"), "v4:192.0.2.10");
});

test("ignores an invalid Cloudflare header and uses the socket IP fallback", () => {
  const req = {
    get: () => "not-an-ip",
    ip: undefined,
    socket: { remoteAddress: "198.51.100.4" }
  };
  assert.equal(rateLimitKey(req), "v4:198.51.100.4");
});

test("uses a valid Cloudflare client IP before the proxy IP", () => {
  const req = {
    get: () => "203.0.113.20",
    ip: "10.0.0.2",
    socket: { remoteAddress: "10.0.0.2" }
  };
  assert.equal(rateLimitKey(req), "v4:203.0.113.20");
});

test("returns a stable fallback when no valid address is available", () => {
  assert.equal(rateLimitKey({ get: () => null }), "unknown");
});
