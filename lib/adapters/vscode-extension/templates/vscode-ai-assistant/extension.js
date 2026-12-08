// دستیار AI: کلید فقط در SecretStorage؛ ارسال و نوشتن فقط با تأیید کاربر.
const vscode = require('vscode');
const KEY = '{{SLUG}}.apiKey';
const TIMEOUT_MS = 20000;

async function callModel(context, text) {
  const key = await context.secrets.get(KEY);
  if (!key) return { ok: false, error: 'کلید API تنظیم نشده است.' };
  const cfg = vscode.workspace.getConfiguration('{{SLUG}}');
  const endpoint = String(cfg.get('endpoint') || '');
  const model = String(cfg.get('model') || 'gpt-4o-mini');
  if (!/^https:\/\//.test(endpoint)) return { ok: false, error: 'آدرس سرویس نامعتبر است.' };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(endpoint, {
      method: 'POST', signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      body: JSON.stringify({ model, messages: [{ role: 'user', content: text.slice(0, 12000) }] }),
    });
    if (res.status === 429) return { ok: false, error: 'محدودیت درخواست (429).' };
    if (!res.ok) return { ok: false, error: 'HTTP ' + res.status };
    const data = await res.json();
    const out = data?.choices?.[0]?.message?.content;
    return typeof out === 'string' ? { ok: true, text: out } : { ok: false, error: 'پاسخ نامعتبر' };
  } catch (e) {
    return { ok: false, error: e.name === 'AbortError' ? 'timeout' : e.message };
  } finally { clearTimeout(timer); }
}

async function explain(context) {
  const editor = vscode.window.activeTextEditor;
  if (!editor) return;
  const selection = editor.selection;
  if (selection.isEmpty) return;
  const selected = editor.document.getText(selection).slice(0, 8000);
  const answer = await vscode.window.showWarningMessage(
    'متن انتخاب‌شده برای سرویس هوش مصنوعی ارسال شود؟',
    { modal: true },
    'ارسال'
  );
  if (answer !== 'ارسال') return;
  const r = await callModel(context, selected);
  if (!r.ok) { vscode.window.showErrorMessage(r.error); return; }
  const doc = await vscode.workspace.openTextDocument({ content: r.text, language: 'markdown' });
  await vscode.window.showTextDocument(doc);
}

function activate(context) {
  context.subscriptions.push(vscode.commands.registerCommand('{{SLUG}}.setApiKey', async () => {
    const key = await vscode.window.showInputBox({ prompt: 'کلید API', password: true, ignoreFocusOut: true });
    if (key) { await context.secrets.store(KEY, key.trim()); vscode.window.showInformationMessage('کلید در SecretStorage ذخیره شد.'); }
  }));
  context.subscriptions.push(vscode.commands.registerCommand('{{SLUG}}.explainSelection', () => explain(context)));
}
function deactivate() {}
module.exports = { activate, deactivate };
