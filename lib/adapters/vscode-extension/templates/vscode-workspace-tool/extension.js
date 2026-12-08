// تحلیل workspace: فقط خواندن با API رسمی و نمایش آمار؛ هیچ ارسالی انجام نمی‌شود.
const vscode = require('vscode');

async function analyze() {
  const uris = await vscode.workspace.findFiles('**/*', '**/{node_modules,.git,out}/*', 2000);
  const byExt = new Map();
  let bytes = 0;
  for (const uri of uris) {
    const doc = await vscode.workspace.openTextDocument(uri);
    const size = doc.getText().length;
    bytes += size;
    const ext = uri.path.split('.').pop() || 'بدون پسوند';
    byExt.set(ext, (byExt.get(ext) || 0) + 1);
  }
  const top = [...byExt.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([e, n]) => `${e}: ${n}`).join(' · ');
  vscode.window.showInformationMessage(`${uris.length} فایل · ${Math.round(bytes / 1024)} KB · ${top}`);
}

function activate(context) {
  context.subscriptions.push(vscode.commands.registerCommand('{{SLUG}}.scanWorkspace', analyze));
}
function deactivate() {}
module.exports = { activate, deactivate };
