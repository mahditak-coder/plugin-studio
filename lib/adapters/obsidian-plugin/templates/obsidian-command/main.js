// فرمان ساده در Command Palette.
const { Plugin, Notice } = require('obsidian');

module.exports = class CommandPlugin extends Plugin {
  async onload() {
    this.addCommand({
      id: 'show-vault-stats',
      name: 'نمایش آمار vault',
      callback: () => {
        const notes = this.app.vault.getMarkdownFiles();
        new Notice(`{{NAME}}: ${notes.length} یادداشت مارک‌داون`);
      },
    });
  }
};
