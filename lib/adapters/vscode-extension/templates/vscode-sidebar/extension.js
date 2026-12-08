// Tree View: فایل‌های workspace را با توکن زبان VS Code می‌خواند و TODOها را نشان می‌دهد.
const vscode = require('vscode');

class TodoProvider {
  constructor() { this._onDidChange = new vscode.EventEmitter(); this.onDidChangeTreeData = this._onDidChange.event; }
  refresh() { this._onDidChange.fire(); }
  getTreeItem(item) { return item; }
  async getChildren() {
    const uris = await vscode.workspace.findFiles('**/*.{js,ts,php,md}', '**/node_modules/**', 200);
    const items = [];
    for (const uri of uris) {
      const doc = await vscode.workspace.openTextDocument(uri);
      doc.getText().split(/\r?\n/).forEach((line, i) => {
        if (/TODO|FIXME/.test(line)) {
          const item = new vscode.TreeItem(`${vscode.workspace.asRelativePath(uri)}:${i + 1}`, vscode.TreeItemCollapsibleState.None);
          item.tooltip = line.trim().slice(0, 200);
          item.description = line.trim().slice(0, 60);
          items.push(item);
        }
      });
    }
    return items;
  }
}

function activate(context) {
  const provider = new TodoProvider();
  context.subscriptions.push(vscode.window.registerTreeDataProvider('{{SLUG}}.todoView', provider));
  context.subscriptions.push(vscode.commands.registerCommand('{{SLUG}}.refreshTree', () => provider.refresh()));
}
function deactivate() {}
module.exports = { activate, deactivate };
