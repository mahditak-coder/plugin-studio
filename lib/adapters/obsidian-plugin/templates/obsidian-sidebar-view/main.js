// نمای جانبی اختصاصی با ItemView.
const { Plugin, ItemView, WorkspaceLeaf } = require('obsidian');
const VIEW = '{{SLUG}}-view';

class StatsView extends ItemView {
  constructor(leaf, plugin) { super(leaf); this.plugin = plugin; }
  getViewType() { return VIEW; }
  getDisplayText() { return '{{NAME}}'; }
  getIcon() { return 'bar-chart'; }
  async onOpen() {
    this.render();
    this.registerEvent(this.app.vault.on('modify', () => this.render()));
  }
  render() {
    const el = this.containerEl.children[1];
    el.empty();
    el.createEl('h4', { text: '{{NAME}}' });
    const files = this.app.vault.getMarkdownFiles();
    const tags = new Set();
    for (const f of files) (this.app.metadataCache.getFileCache(f)?.tags || []).forEach((t) => tags.add(t.tag));
    const box = el.createDiv({ cls: 'plugin-studio-panel' });
    for (const [k, v] of [['یادداشت‌ها', files.length], ['تگ‌ها', tags.size]]) {
      const row = box.createDiv({ cls: 'plugin-studio-row' });
      row.createSpan({ text: k }); row.createSpan({ text: String(v) });
    }
  }
}

module.exports = class SidebarPlugin extends Plugin {
  async onload() {
    this.registerView(VIEW, (leaf) => new StatsView(leaf, this));
    this.addRibbonIcon('bar-chart', 'بازکردن {{NAME}}', () => this.openView());
    this.addCommand({ id: 'open-view', name: 'بازکردن نمای آمار', callback: () => this.openView() });
  }
  async openView() {
    const { workspace } = this.app;
    let leaf = workspace.getLeavesOfType(VIEW)[0];
    if (!leaf) { leaf = workspace.getRightLeaf(false); await leaf.setViewState({ type: VIEW, active: true }); }
    workspace.revealLeaf(leaf);
  }
  onunload() { this.app.workspace.detachLeavesOfType(VIEW); }
};
