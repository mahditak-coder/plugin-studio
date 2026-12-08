// Command ساده: ثبت در Command Palette و نمایش پیام.
const vscode = require('vscode');

function activate(context) {
  const cmd = vscode.commands.registerCommand('{{SLUG}}.hello', async () => {
    const name = await vscode.window.showInputBox({ prompt: 'نام شما چیست؟', ignoreFocusOut: true });
    const safe = typeof name === 'string' ? name.trim().slice(0, 80) : '';
    vscode.window.showInformationMessage(`سلام ${safe || 'دوست'} از {{NAME}}`);
  });
  context.subscriptions.push(cmd);
}
function deactivate() {}
module.exports = { activate, deactivate };
