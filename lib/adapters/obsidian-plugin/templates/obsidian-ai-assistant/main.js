// دستیار AI Obsidian: کلید در data.json و ماسک؛ ارسال یادداشت فقط با تأیید.
const { Plugin, Notice, PluginSettingTab, Setting, Modal, MarkdownView, requestUrl } = require('obsidian');

const DEFAULTS = { endpoint: 'https://api.openai.com/v1/chat/completions', model: 'gpt-4o-mini', apiKey: '' };
const TIMEOUT_MS = 20000;

function mask(key) {
  const s = String(key || '');
  return s ? '•'.repeat(Math.max(0, s.length - 4)) + s.slice(-4) : '';
}

class ConfirmModal extends Modal {
  constructor(app, text, onConfirm) { super(app); this.text = text; this.onConfirm = onConfirm; }
  onOpen() {
    this.titleEl.setText('ارسال به سرویس هوش مصنوعی');
    this.contentEl.createEl('p', { text: `حدود ${this.text.length} نویسه از یادداشت فعال به API خارجی ارسال می‌شود. ادامه؟` });
    const pre = this.contentEl.createEl('pre', { cls: 'plugin-studio-mono' });
    pre.setText(this.text.slice(0, 500));
    new Setting(this.contentEl).addButton((b) => b.setButtonText('ارسال').setCta().onClick(() => { this.onConfirm(); this.close(); }))
      .addButton((b) => b.setButtonText('انصراف').onClick(() => this.close()));
  }
}

class SettingsTab extends PluginSettingTab {
  constructor(app, plugin) { super(app, plugin); this.plugin = plugin; }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl('h3', { text: '{{NAME}}' });
    new Setting(containerEl).setName('آدرس سرویس').addText((t) => t.setValue(this.plugin.settings.endpoint).onChange(async (v) => { this.plugin.settings.endpoint = v.trim().slice(0, 300); await this.plugin.saveSettings(); }));
    new Setting(containerEl).setName('مدل').addText((t) => t.setValue(this.plugin.settings.model).onChange(async (v) => { this.plugin.settings.model = v.trim().replace(/[^A-Za-z0-9._:-]/g, '').slice(0, 80); await this.plugin.saveSettings(); }));
    new Setting(containerEl).setName('کلید API').setDesc('در فایل ذخیره می‌شود و فقط ماسک نمایش داده می‌شود.')
      .addText((t) => { t.setPlaceholder('sk-...'); t.inputEl.type = 'password'; t.setValue(mask(this.plugin.settings.apiKey)); t.onChange(async (v) => { const raw = v.trim(); if (!raw || raw.includes('•')) return; this.plugin.settings.apiKey = raw; await this.plugin.saveSettings(); t.setValue(mask(raw)); }); });
  }
}

module.exports = class AIPlugin extends Plugin {
  async onload() {
    await this.loadSettings();
    this.addSettingTab(new SettingsTab(this.app, this));
    this.addCommand({ id: 'summarize-note', name: 'خلاصه‌سازی یادداشت فعال با AI', callback: () => this.summarize() });
  }
  async loadSettings() { this.settings = Object.assign({}, DEFAULTS, await this.loadData()); }
  async saveSettings() { await this.saveData(this.settings); }

  summarize() {
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    if (!view) { new Notice('یادداشت فعالی وجود ندارد.'); return; }
    if (!this.settings.apiKey) { new Notice('کلید API تنظیم نشده است.'); return; }
    const text = view.editor.getValue().slice(0, 8000);
    if (!text.trim()) { new Notice('یادداشت خالی است.'); return; }
    new ConfirmModal(this.app, text, async () => {
      try {
        const out = await this.request(text);
        new Notice(`خلاصه: ${out.slice(0, 400)}`, 10000);
      } catch (e) { new Notice(`خطا: ${e.message}`, 8000); }
    }).open();
  }

  async request(text) {
    const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), TIMEOUT_MS));
    const res = await Promise.race([
      requestUrl({
        url: this.settings.endpoint, method: 'POST', throw: false,
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + this.settings.apiKey },
        body: JSON.stringify({ model: this.settings.model, messages: [{ role: 'system', content: 'خلاصهٔ کوتاه فارسی بنویس.' }, { role: 'user', content: text }] }),
      }),
      timeout,
    ]);
    if (res.status === 429) throw new Error('محدودیت درخواست (429)');
    if (res.status < 200 || res.status >= 300) throw new Error('HTTP ' + res.status);
    const data = res.json;
    const out = data?.choices?.[0]?.message?.content;
    if (typeof out !== 'string' || !out.trim()) throw new Error('پاسخ نامعتبر');
    return out.slice(0, 4000);
  }
};
