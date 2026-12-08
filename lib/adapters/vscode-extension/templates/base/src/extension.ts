// نمونهٔ TypeScript: تایپ‌شده و مستقل از منطق runtime اصلی extension.js.
import * as vscode from 'vscode';

export function activate(context: vscode.ExtensionContext): void {
  const disposable = vscode.commands.registerCommand('{{SLUG}}.typedHello', () => {
    vscode.window.showInformationMessage('سلام از {{NAME}} (TypeScript)');
  });
  context.subscriptions.push(disposable);
}

export function deactivate(): void {}
