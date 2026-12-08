// Language features: completion، hover، diagnostics، formatter و code action.
const vscode = require('vscode');
const LANG = '{{SLUG}}-lang';

function activate(context) {
  const completion = vscode.languages.registerCompletionItemProvider(LANG, {
    provideCompletionItems() {
      const item = new vscode.CompletionItem('pluginStudio', vscode.CompletionItemKind.Snippet);
      item.insertText = new vscode.SnippetString('pluginStudio(${1:value})');
      item.documentation = 'نمونهٔ completion';
      return [item];
    },
  });
  const hover = vscode.languages.registerHoverProvider(LANG, {
    provideHover(doc, pos) {
      const range = doc.getWordRangeAtPosition(pos);
      if (!range) return;
      return new vscode.Hover(new vscode.MarkdownString(`کلمه: **${doc.getText(range)}**`));
    },
  });
  const diagnostics = vscode.languages.createDiagnosticCollection('{{SLUG}}');
  const refresh = () => {
    const editor = vscode.window.activeTextEditor;
    if (!editor || editor.document.languageId !== LANG) return;
    diagnostics.set(editor.document.uri, []);
  };
  const formatter = vscode.languages.registerDocumentFormattingEditProvider(LANG, {
    provideDocumentFormattingEdits(doc) {
      const text = doc.getText().split(/\r?\n/).map((l) => l.replace(/\s+$/, '')).join('\n');
      return [vscode.TextEdit.replace(new vscode.Range(0, 0, doc.lineCount, 0), text)];
    },
  });
  const codeAction = vscode.languages.registerCodeActionsProvider(LANG, {
    provideCodeActions() {
      const action = new vscode.CodeAction('مرتب‌سازی ساده', vscode.CodeActionKind.Refactor);
      action.command = { command: '{{SLUG}}.format', title: 'مرتب‌سازی' };
      return [action];
    },
  });
  const formatCmd = vscode.commands.registerCommand('{{SLUG}}.format', () => vscode.commands.executeCommand('editor.action.formatDocument'));
  context.subscriptions.push(completion, hover, diagnostics, formatter, codeAction, formatCmd, vscode.workspace.onDidChangeTextDocument(refresh));
}
function deactivate() {}
module.exports = { activate, deactivate };
