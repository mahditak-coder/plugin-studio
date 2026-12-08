// Webview Panel با CSP سخت‌گیرانه و پیام محدود.
const vscode = require('vscode');
const path = require('node:path');
const fs = require('node:fs');

function activate(context) {
  const cmd = vscode.commands.registerCommand('{{SLUG}}.openPanel', () => {
    const panel = vscode.window.createWebviewPanel('{{SLUG}}.panel', '{{NAME}}', vscode.ViewColumn.One, {
      enableScripts: true,
      localResourceRoots: [vscode.Uri.joinPath(context.extensionUri, 'media')],
    });
    const media = vscode.Uri.joinPath(context.extensionUri, 'media');
    const htmlPath = path.join(media.fsPath, 'webview.html');
    let html = fs.readFileSync(htmlPath, 'utf8');
    html = html.replace('__CSP_SOURCE__', panel.webview.cspSource).replace('__NONCE__', 'plugin-studio');
    panel.webview.html = html;
    panel.webview.onDidReceiveMessage((msg) => {
      if (!msg || msg.type !== 'hello' || typeof msg.text !== 'string') return;
      vscode.window.showInformationMessage(msg.text.slice(0, 120));
    });
  });
  context.subscriptions.push(cmd);
}
function deactivate() {}
module.exports = { activate, deactivate };
