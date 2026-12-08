// درخواست HTTP با timeout و خطاهای مشخص؛ token هرگز در پیام خطا نمی‌آید.
async function requestJson(url, { method = 'GET', headers = {}, body = null, timeoutMs = 15000 } = {}) {
  if (typeof url !== 'string' || !/^https?:\/\//.test(url)) throw new Error('آدرس سرویس نامعتبر است');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { method, signal: controller.signal, headers: { 'Content-Type': 'application/json', ...headers }, body: body ? JSON.stringify(body) : undefined });
    if (res.status === 401 || res.status === 403) throw new Error('401 unauthorized');
    if (res.status === 429) throw new Error('429 rate limited');
    if (res.status >= 500) throw new Error('5xx server error');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('timeout');
    throw e;
  } finally { clearTimeout(timer); }
}
function redact(text, token) { return token ? String(text).split(token).join('[REDACTED]') : String(text); }
module.exports = { requestJson, redact };
