// rate limit ساده per-user در حافظه.
const buckets = new Map();
function rateLimit(userId, { limit = 20, windowMs = 60000 } = {}) {
  const now = Date.now();
  const b = buckets.get(String(userId)) || { start: now, count: 0 };
  if (now - b.start > windowMs) { b.start = now; b.count = 0; }
  b.count++;
  buckets.set(String(userId), b);
  return b.count <= limit;
}
module.exports = { rateLimit };
