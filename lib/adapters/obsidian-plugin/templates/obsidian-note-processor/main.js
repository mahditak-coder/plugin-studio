// پردازش frontmatter: مرتب‌سازی کلیدها با پیش‌نمایش و تأیید.
const { Plugin, Notice, Modal, Setting, TFile } = require('obsidian');

function splitFrontmatter(text) {
  const m = String(text).match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return null;
  return { block: m[0], body: text.slice(m[0].length), lines: m[1].split(/\r?\n/).filter((l) => l.trim() && !/^\s*#/.test(l)) };
}

class PreviewModal extends Modal {
  constructor(app, before, after, apply) { super(app); this.before = before; this.after = after; this.apply = apply; }
  onOpen() {
    this.titleEl.setText('پیش‌نمایش تغییر frontmatter');
    this.contentEl.createEl('p', { text: 'فقط پس از تأیید نوشته می‌شود.' });
    const pre = this.contentEl.createEl('pre', { cls: 'plugin-studio-mono' });
    pre.setText(`--- BEFORE ---\n${this.before}\n\n--- AFTER ---\n${this.after}`);
    new Setting(this.contentEl).addButton((b) => b.setButtonText('اعمال').setCta().onClick(async () => { await this.apply(); this.close(); }))
      .addButton((b) => b.setButtonText('انصراف').onClick(() => this.close()));
  }
}

module.exports = class NoteProcessorPlugin extends Plugin {
  async onload() {
    this.addCommand({
      id: 'sort-frontmatter',
      name: 'مرتب‌سازی frontmatter یادداشت فعال',
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        const ok = file instanceof TFile && file.extension === 'md';
        if (!checking && ok) this.process(file);
        return ok;
      },
    });
  }
  async process(file) {
    const text = await this.app.vault.read(file);
    const fm = splitFrontmatter(text);
    if (!fm) { new Notice('frontmatter یافت نشد.'); return; }
    const sorted = [...fm.lines].sort((a, b) => a.localeCompare(b));
    const after = `---\n${sorted.join('\n')}\n---\n` + fm.body;
    new PreviewModal(this.app, fm.lines.join('\n'), sorted.join('\n'), async () => {
      await this.app.vault.modify(file, after);
      new Notice('frontmatter مرتب شد.');
    }).open();
  }
};
