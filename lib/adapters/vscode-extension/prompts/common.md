# قواعد VS Code Extension

- package.json معتبر با engines.vscode، publisher و contributes.
- activationEvents حداقلی (onCommand/onView/onLanguage)؛ از * پرهیز کن.
- commandهای contributes در کد با vscode.commands.registerCommand ثبت شوند.
- فایل‌های ارجاع‌شده (main، icon، snippets، themes، media) باید وجود داشته باشند.
- هیچ secretی در source یا settings.json نباشد؛ از context.secrets استفاده کن.
- دسترسی به workspace فقط با API رسمی و بدون ارسال خودکار داده.
- محتوای webview با CSP و بدون remote script.
