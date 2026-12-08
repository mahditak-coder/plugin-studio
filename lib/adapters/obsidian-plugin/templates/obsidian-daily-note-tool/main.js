// ساخت یادداشت روزانه از قالب، فقط با تأیید.
const { Plugin, Notice, Modal, Setting, normalizePath } = require('obsidian');

function today() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

class ConfirmModal extends Modal {
  constructor(app, path, exists, create) { super(app); this.path = path; this.exists = exists; this.create = create; }
  onOpen() {
    this.titleEl.setText('یادداشت روزانه');
    this.contentEl.createEl('p', { text: this.exists ? `یادداشت «${this.path}» وجود دارد. باز شود؟` : `یادداشت «${this.path}» ساخته شود؟` });
    new Setting(this.contentEl).addButton((b) => b.setButtonText(this.exists ? 'بازکردن' : 'ساخت').setCta().onClick(async () => { await this.create(); this.close(); }))
      .addButton((b) => b.setButtonText('انصراف').onClick(() => this.close()));
  }
}

module.exports = class DailyNotePlugin extends Plugin {
  async onload() {
    this.addCommand({ id: 'create-daily', name: 'ساخت یادداشت روزانه از قالب', callback: () => this.run() });
  }
  async run() {
    const date = today();
    const rel = normalizePath(`Daily/${date}.md`);
    if (rel.split('/').includes('..')) { new Notice('مسیر نامعتبر.'); return; }
    const exists = await this.app.vault.adapter.exists(rel);
    new ConfirmModal(this.app, rel, exists, async () => {
      let file = this.app.vault.getAbstractFileByPath(rel);
      if (!file) {
        file = await this.app.vault.create(rel, `# ${date}\n\n## کارها\n- [ ] \n\n## یادداشت\n`);
      }
      await this.app.workspace.getLeaf(true).openFile(file);
    }).open();
  }
};
