// تحلیل لینک‌ها، تگ‌ها و یادداشت‌های یتیم (فقط خواندن).
const { Plugin, Notice, Modal } = require('obsidian');

class ReportModal extends Modal {
  constructor(app, rows) { super(app); this.rows = rows; }
  onOpen() {
    this.titleEl.setText('{{NAME}} · گزارش vault');
    const box = this.contentEl.createDiv({ cls: 'plugin-studio-panel' });
    for (const [k, v] of this.rows) {
      const row = box.createDiv({ cls: 'plugin-studio-row' });
      row.createSpan({ text: k }); row.createSpan({ text: String(v), cls: 'plugin-studio-mono' });
    }
    this.contentEl.createEl('p', { text: 'این گزارش فقط خوانده شده است و هیچ فایلی تغییر نکرد.', cls: 'plugin-studio-muted' });
  }
}

module.exports = class KnowledgePlugin extends Plugin {
  async onload() {
    this.addCommand({ id: 'analyze-vault', name: 'تحلیل ساختار vault', callback: () => this.analyze() });
  }
  analyze() {
    const files = this.app.vault.getMarkdownFiles();
    const linked = new Set();
    const tags = new Set();
    let links = 0;
    for (const f of files) {
      const cache = this.app.metadataCache.getFileCache(f);
      for (const l of cache?.links || []) { links++; linked.add(l.link); }
      (cache?.tags || []).forEach((t) => tags.add(t.tag));
    }
    const names = new Set(files.map((f) => f.basename));
    const orphans = files.filter((f) => !linked.has(f.basename)).length;
    const broken = [...linked].filter((l) => !names.has(l.split('#')[0])).length;
    new ReportModal(this.app, [['یادداشت‌ها', files.length], ['لینک‌ها', links], ['تگ‌های یکتا', tags.size], ['یادداشت یتیم', orphans], ['لینک شکسته', broken]]).open();
  }
};
