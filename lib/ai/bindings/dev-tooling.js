// binding ابزارهای توسعه: کلید فقط از env یا فایل تنظیمات ۶۰۰؛ در Action از input/secrets.
import YAML from 'yaml';

const client = String.raw`// لایهٔ AI {{NAME}} (Plugin Studio). کلید فقط از محیط یا فایل تنظیمات ۶۰۰.
const fs = require('node:fs');
const path = require('node:path');
const TIMEOUT_MS = 30000;

function configPath() {
  return process.env.PS_AI_CONFIG || path.join(process.env.HOME || '', '.config', '{{SLUG}}', 'config.json');
}
function loadConfig() {
  let file = {};
  try {
    const p = configPath();
    const st = fs.statSync(p);
    if ((st.mode & 0o077) !== 0) throw new Error('permission فایل تنظیمات باید 600 باشد');
    file = JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch (e) { if (e.code !== 'ENOENT') console.warn('AI config:', e.message); }
  return {
    apiKey: process.env.PS_AI_API_KEY || file.apiKey || '',
    provider: process.env.PS_AI_PROVIDER || file.provider || 'openai-compatible',
    model: process.env.PS_AI_MODEL || file.model || 'gpt-4o-mini',
    endpoint: process.env.PS_AI_ENDPOINT || file.endpoint || 'https://api.openai.com/v1/chat/completions',
  };
}

async function ask(text, options = {}) {
  if (options.noAi) return { ok: false, error: 'حالت --no-ai فعال است.' };
  const c = loadConfig();
  if (!c.apiKey) return { ok: false, error: 'کلید API تنظیم نشده است؛ --no-ai برای اجرای بدون AI.' };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(c.endpoint, {
      method: 'POST', signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + c.apiKey },
      body: JSON.stringify({ model: c.model, messages: [{ role: 'user', content: String(text).slice(0, 12000) }] }),
    });
    if (res.status === 401 || res.status === 403) return { ok: false, error: 'کلید نامعتبر است.' };
    if (res.status === 429) return { ok: false, error: 'محدودیت درخواست (429).' };
    if (res.status >= 500) return { ok: false, error: 'خطای سرور ' + res.status };
    if (!res.ok) return { ok: false, error: 'HTTP ' + res.status };
    const data = await res.json();
    const out = data && data.choices && data.choices[0] && data.choices[0].message ? data.choices[0].message.content : '';
    return out ? { ok: true, text: String(out).slice(0, 8000) } : { ok: false, error: 'پاسخ نامعتبر' };
  } catch (e) {
    return { ok: false, error: e.name === 'AbortError' ? 'timeout' : String(e.message).slice(0, 200) };
  } finally { clearTimeout(timer); }
}

module.exports = { loadConfig, ask, configPath };
`;

const actionAi = String.raw`// پوشش AI برای GitHub Action: کلید فقط از input/secrets و با setSecret ماسک می‌شود.
function actionInputs(core) {
  const key = core.getInput('openai-api-key');
  if (key) core.setSecret(key);
  return { key, noAi: !key };
}
module.exports = { actionInputs };
`;

export default {
  id: 'dev-tooling', platform: 'dev-tooling',
  keyStore: 'env یا ~/.config/<tool>/config.json با permission 600؛ در GitHub Action از input/secrets',
  files(ctx) {
    return ctx.subtype === 'github-action-js'
      ? [{ rel: 'src/ai.js', content: actionAi }]
      : [{ rel: 'ai/client.js', content: client }];
  },
  inject(ctx) {
    const out = [];
    if (ctx.subtype === 'github-action-js' && ctx.has('src/main.js')) {
      out.push({ rel: 'src/main.js', mode: 'replace', find: "const core = require('./actions');", content: "const core = require('./actions');\nconst ai = require('./ai');\nconst aiState = ai.actionInputs(core);" });
    }
    if (ctx.has('bin/cli.js')) {
      out.push({ rel: 'bin/cli.js', mode: 'replace', find: 'const opts = parseArgs(process.argv.slice(2));', content: "const opts = parseArgs(process.argv.slice(2));\nconst ai = require('../ai/client');" });
    }
    return out;
  },
  manifestFiles(ctx) { return ctx.subtype === 'github-action-js' && ctx.has('action.yml') ? ['action.yml'] : []; },
  manifestPatchText(ctx, text) {
    const doc = YAML.parse(text);
    doc.inputs = doc.inputs || {};
    if (!doc.inputs['openai-api-key']) doc.inputs['openai-api-key'] = { description: 'کلید API هوش مصنوعی (از secrets)', required: false };
    return YAML.stringify(doc);
  },
  readmeFiles() { return ['README.md']; },
  readme(ctx) {
    return `## حریم خصوصی هوش مصنوعی\nکلید فقط از متغیر محیطی یا فایل تنظیمات با دسترسی ۶۰۰ خوانده می‌شود و در سورس/مخزن نیست. متن فقط پس از اجرای شما به ${ctx.provider.host} ارسال می‌شود. در GitHub Action کلید از input/secrets گرفته و با setSecret ماسک می‌شود و هرگز در لاگ چاپ نمی‌گردد. گزینهٔ --no-ai برای اجرای بدون AI وجود دارد.`;
  },
  keyPatterns(ctx) {
    return ctx.subtype === 'github-action-js'
      ? [/getInput\s*\(\s*['"]openai-api-key/, /setSecret/]
      : [/process\.env\./, /0o077|0o600/];
  },
  forbiddenLayers(ctx) {
    const bad = [];
    for (const rel of ctx.files.filter((f) => /(^|\/)config\.json$/.test(f) && !/example/i.test(f))) {
      const src = ctx.read(rel);
      if (/apiKey|api_key|token/i.test(src)) bad.push({ rel, src, reason: 'کلید در فایل تنظیمات داخل مخزن' });
    }
    return bad;
  },
  hostCheck() { return { ok: true, detail: 'درخواست از فرایند Node یا Action انجام می‌شود؛ host permission لازم نیست.' }; },
  permissions(ctx) {
    return [
      { name: 'PS_AI_API_KEY یا ~/.config/{{SLUG}}/config.json (600)', reason: 'کلید AI' },
      ...(ctx.subtype === 'github-action-js' ? [{ name: 'input: openai-api-key', reason: 'در Action از secrets' }] : []),
    ];
  },
};
