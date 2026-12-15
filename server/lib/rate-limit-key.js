const net = require("node:net");

function expandIPv6(address) {
  let value = address.toLowerCase().split("%")[0];

  // Convert an embedded dotted IPv4 tail to its hexadecimal form.
  if (value.includes(".")) {
    const lastColon = value.lastIndexOf(":");
    const ipv4 = value.slice(lastColon + 1).split(".").map(Number);
    if (ipv4.length !== 4 || ipv4.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
      return null;
    }
    const high = ((ipv4[0] << 8) | ipv4[1]).toString(16);
    const low = ((ipv4[2] << 8) | ipv4[3]).toString(16);
    value = value.slice(0, lastColon + 1) + high + ":" + low;
  }

  const halves = value.split("::");
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(":") : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - left.length - right.length;
  if ((halves.length === 1 && missing !== 0) || missing < 0) return null;

  const groups = [
    ...left,
    ...Array(missing).fill("0"),
    ...right
  ];
  if (groups.length !== 8 || groups.some((group) => !/^[0-9a-f]{1,4}$/.test(group))) {
    return null;
  }
  return groups.map((group) => group.padStart(4, "0"));
}

function normalizeRateLimitIp(address) {
  if (typeof address !== "string") return null;
  const ip = address.trim();
  const version = net.isIP(ip);
  if (version === 4) return `v4:${ip}`;
  if (version !== 6) return null;

  const groups = expandIPv6(ip);
  if (!groups) return null;

  // Treat IPv4-mapped IPv6 addresses as their embedded IPv4 address.
  if (
    groups.slice(0, 5).every((group) => group === "0000") &&
    groups[5] === "ffff"
  ) {
    const high = Number.parseInt(groups[6], 16);
    const low = Number.parseInt(groups[7], 16);
    return `v4:${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`;
  }

  // Group IPv6 clients by /56 to prevent trivial address rotation bypasses.
  return `v6:${groups[0]}:${groups[1]}:${groups[2]}:${groups[3].slice(0, 2)}00::/56`;
}

function rateLimitKey(req) {
  const forwarded = typeof req.get === "function" ? req.get("CF-Connecting-IP") : null;
  const forwardedKey = normalizeRateLimitIp(forwarded);
  if (forwardedKey) return forwardedKey;

  const directKey = normalizeRateLimitIp(req.ip);
  if (directKey) return directKey;

  const socketKey = normalizeRateLimitIp(req.socket && req.socket.remoteAddress);
  return socketKey || "unknown";
}

module.exports = { normalizeRateLimitIp, rateLimitKey };
