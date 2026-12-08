// قطعه‌کد AI برای Obsidian: کلید در settings و requestUrl خود Obsidian.
export const obsidianRegister = String.raw`// لایهٔ AI {{NAME}} — تنظیمات ماسک‌شده و ارسال فقط با تأیید.
const { PluginSettingTab, Setting, Notice, Modal, MarkdownView, requestUrl } = require('obsidian');
const DEFAULTS = { provider: 'openai-compatible', endpoint: 'https://api.openai.com/v1/chat/completions', model: 'gpt-4o-mini', apiKey: '', timeout: 30000 };
const TIMEOUT_MS = 30000;

const mask = (k) => (k ? '•'.repeat(Math.max(0, String(k).length - 4)) + String(k).slice(-4) : '');

class AiSettingsTab extends PluginSettingTab {
  constructor(app, plugin) { super(app, plugin); this.plugin = plugin; }
  display() {
    const { containerEl } = this; containerEl.empty();
    containerEl.createEl('h3', { text: 'تنظیمات هوش مصنوعی' });
    const s = this.plugin.aiSettings;
    new Setting(containerEl).setName('Provider').addText((t) => t.setValue(s.provider).onChange(async (v) => { s.provider = v.trim().slice(0, 60); await this.plugin.saveAiSettings(); }));
    new Setting(containerEl).setName('Endpoint').addText((t) => t.setValue(s.endpoint).onChange(async (v) => { s.endpoint = v.trim().slice(0, 300); await this.plugin.saveAiSettings(); }));
    new Setting(containerEl).setName('Model').addText((t) => t.setValue(s.model).onChange(async (v) => { s.model = v.trim().slice(0, 80); await this.plugin.saveAiSettings(); }));
    new Setting(containerEl).setName('API Key').setDesc('فقط ماسک نمایش داده می‌شود.').addText((t) => {
      t.inputEl.type = 'password'; t.setValue(mask(s.apiKey));
      t.onChange(async (v) => { const raw = v.trim(); if (!raw || raw.includes('•')) return; s.apiKey = raw; await this.plugin.saveAiSettings(); t.setValue(mask(raw)); });
    });
    containerEl.createEl('p', { text: 'هشدار: کلید در فایل تنظیمات افزونه ذخیره می‌شود؛ دستگاه خود را ایمن نگه دارید.', cls: 'mod-warning' });
  }
}

class ConfirmModal extends Modal {
  constructor(app, text, onOk) { super(app); this.text = text; this.onOk = onOk; }
  onOpen() {
    this.titleEl.setText('ارسال به سرویس AI');
    this.contentEl.createEl('p', { text: 'حدود ' + this.text.length + ' نویسه ارسال می‌شود. ادامه؟' });
    new Setting(this.contentEl).addButton((b) => b.setButtonText('ارسال').setCta().onClick(() => { this.onOk(); this.close(); }))
      .addButton((b) => b.setButtonText('انصراف').onClick(() => this.close()));
  }
}

async function request(plugin, text) {
  const s = plugin.aiSettings;
  if (!s.apiKey) return { ok: false, error: 'کلید API تنظیم نشده است.' };
  const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), TIMEOUT_MS));
  try {
    const res = await Promise.race([requestUrl({ url: s.endpoint, method: 'POST', throw: false,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + s.apiKey },
      body: JSON.stringify({ model: s.model, messages: [{ role: 'user', content: String(text).slice(0, 12000) }] }) }), timeout]);
    if (res.status === 401 || res.status === 403) return { ok: false, error: 'کلید نامعتبر است.' };
    if (res.status === 429) return { ok: false, error: 'محدودیت درخواست (429).' };
    if (res.status >= 500 || res.status < 200 || res.status >= 300) return { ok: false, error: 'HTTP ' + res.status };
    const out = res.json?.choices?.[0]?.message?.content;
    return typeof out === 'string' ? { ok: true, text: out.slice(0, 8000) } : { ok: false, error: 'پاسخ نامعتبر' };
  } catch (e) { return { ok: false, error: e.message === 'timeout' ? 'timeout' : String(e.message).slice(0, 200) }; }
}

module.exports = async function register(plugin) {
  plugin.aiSettings = Object.assign({}, DEFAULTS, await plugin.loadData());
  plugin.saveAiSettings = () => plugin.saveData(plugin.aiSettings);
  plugin.addSettingTab(new AiSettingsTab(plugin.app, plugin));
  plugin.addCommand({ id: 'ai-summarize', name: 'AI: خلاصه‌سازی', callback: () => {
    const view = plugin.app.workspace.getActiveViewOfType(MarkdownView);
    if (!view) { new Notice('یادداشت فعالی وجود ندارد.'); return; }
    const text = view.editor.getValue().slice(0, 12000);
    new ConfirmModal(plugin.app, text, async () => {
      const r = await request(plugin, text);
      new Notice(r.ok ? 'خلاصه: ' + r.text.slice(0, 400) : 'خطا: ' + r.error, 10000);
    }).open();
  } });
};
`;
