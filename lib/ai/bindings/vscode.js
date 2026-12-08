// binding VS Code: کلید در SecretStorage و درخواست در extension host.
import { vscodeClient, vscodeRegister } from '../snippets/vscode.js';

export default {
  id: 'vscode', platform: 'vscode',
  keyStore: 'SecretStorage (context.secrets)',
  files(ctx) {
    const out = [{ rel: 'ai/client.js', content: vscodeClient }, { rel: 'ai/register.js', content: vscodeRegister }];
    if (!ctx.has('extension.js')) out.push({ rel: 'extension.js', content: `const vscode = require('vscode');\nfunction activate(context) {\n  require('./ai/register').activate(context);\n}\nfunction deactivate() {}\nmodule.exports = { activate, deactivate };\n` });
    return out;
  },
  inject(ctx) {
    if (!ctx.has('extension.js')) return [];
    return [{ rel: 'extension.js', mode: 'replace', find: 'function activate(context) {', content: `function activate(context) {\n  require('./ai/register').activate(context);` }];
  },
  manifestFiles() { return ['package.json']; },
  manifestPatch(ctx, m) {
    if (!m.main) m.main = './extension.js';
    m.activationEvents = [...new Set([...(m.activationEvents || []), `onCommand:${ctx.slug}.ai.ask`, `onCommand:${ctx.slug}.ai.setKey`])];
    m.contributes = m.contributes || {};
    m.contributes.commands = [...(m.contributes.commands || []),
      { command: `${ctx.slug}.ai.ask`, title: 'Plugin Studio AI: پرسش' },
      { command: `${ctx.slug}.ai.setKey`, title: 'Plugin Studio AI: کلید API' }];
    return m;
  },
  readmeFiles() { return ['README.md']; },
  readme(ctx) { return `## حریم خصوصی هوش مصنوعی\nکلید در SecretStorage است و فقط انتخاب/فایل فعال پس از تأیید شما به ${ctx.provider.host} ارسال می‌شود؛ کل workspace هرگز.`; },
  keyPatterns() { return [/context\.secrets/, /secrets\.get/]; },
  forbiddenLayers(ctx) {
    const bad = [];
    for (const rel of ctx.files.filter((f) => /^media\//.test(f) && /\.(html|js)$/.test(f))) {
      const src = ctx.read(rel);
      if (/aiKey|secrets\.|api[_-]?key/i.test(src)) bad.push({ rel, src, reason: 'کلید در webview' });
    }
    return bad;
  },
  hostCheck() { return { ok: true, detail: 'fetch از extension host انجام می‌شود.' }; },
  permissions() { return [{ name: 'SecretStorage', reason: 'نگهداری کلید API' }]; },
};
