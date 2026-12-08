// قطعه‌کد AI برای VS Code: کلید فقط در SecretStorage.
export const vscodeClient = String.raw`// لایهٔ AI {{NAME}} — کلید در SecretStorage و درخواست در extension host.
const KEY = '{{SLUG}}.aiKey';
const DEFAULTS = { provider: 'openai-compatible', endpoint: 'https://api.openai.com/v1/chat/completions', model: 'gpt-4o-mini', timeout: 30000 };

async function settings(context) {
  const cfg = vscode.workspace.getConfiguration('{{SLUG}}');
  return {
    apiKey: (await context.secrets.get(KEY)) || '',
    provider: String(cfg.get('ai.provider') || DEFAULTS.provider),
    endpoint: String(cfg.get('ai.endpoint') || DEFAULTS.endpoint),
    model: String(cfg.get('ai.model') || DEFAULTS.model),
    timeout: Math.min(120000, Math.max(5000, Number(cfg.get('ai.timeout')) || DEFAULTS.timeout)),
  };
}

async function request(context, text, system) {
  const s = await settings(context);
  if (!s.apiKey) return { ok: false, error: 'کلید API تنظیم نشده است.' };
  if (!/^https:\/\//.test(s.endpoint)) return { ok: false, error: 'آدرس سرویس باید https باشد.' };
  for (let attempt = 0; attempt < 3; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), s.timeout);
    try {
      const res = await fetch(s.endpoint, {
        method: 'POST', signal: controller.signal,
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + s.apiKey },
        body: JSON.stringify({ model: s.model, messages: [...(system ? [{ role: 'system', content: system }] : []), { role: 'user', content: String(text).slice(0, 12000) }] }),
      });
      if (res.status === 401 || res.status === 403) return { ok: false, error: 'کلید نامعتبر است.' };
      if ((res.status === 429 || res.status >= 500) && attempt < 2) continue;
      if (!res.ok) return { ok: false, error: 'HTTP ' + res.status };
      const data = await res.json();
      const out = data?.choices?.[0]?.message?.content;
      return typeof out === 'string' ? { ok: true, text: out.slice(0, 8000) } : { ok: false, error: 'پاسخ نامعتبر' };
    } catch (e) {
      return { ok: false, error: e.name === 'AbortError' ? 'timeout' : String(e.message).slice(0, 200) };
    } finally { clearTimeout(timer); }
  }
  return { ok: false, error: 'تلاش‌ها ناموفق بود.' };
}

module.exports = { settings, request, KEY, DEFAULTS };
`;

export const vscodeRegister = String.raw`// ثبت فرمان‌های AI و تأیید قبل از ارسال محتوا.
const vscode = require('vscode');
const client = require('./client');

function activate(context) {
  context.subscriptions.push(vscode.commands.registerCommand('{{SLUG}}.ai.setKey', async () => {
    const key = await vscode.window.showInputBox({ prompt: 'کلید API (فقط در SecretStorage)', password: true, ignoreFocusOut: true });
    if (key) { await context.secrets.store(client.KEY, key.trim()); vscode.window.showInformationMessage('کلید ذخیره شد.'); }
  }));
  context.subscriptions.push(vscode.commands.registerCommand('{{SLUG}}.ai.ask', async () => {
    const editor = vscode.window.activeTextEditor;
    if (!editor) return;
    const selected = editor.document.getText(editor.selection).slice(0, 12000);
    if (!selected) { vscode.window.showInformationMessage('متنی انتخاب نشده است.'); return; }
    const confirm = await vscode.window.showWarningMessage('حدود ' + selected.length + ' نویسه برای سرویس AI ارسال شود؟', { modal: true }, 'ارسال');
    if (confirm !== 'ارسال') return;
    const r = await client.request(context, selected);
    if (!r.ok) { vscode.window.showErrorMessage(r.error); return; }
    const doc = await vscode.workspace.openTextDocument({ content: r.text, language: 'markdown' });
    await vscode.window.showTextDocument(doc, { preview: true });
  }));
}
module.exports = { activate };
`;
