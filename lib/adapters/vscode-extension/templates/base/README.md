# {{NAME}}

افزونهٔ VS Code ساخته‌شده با Plugin Studio.

## اجرای محلی

1. `npm install`
2. `npm run compile` (اختیاری؛ فایل `extension.js` آماده است)
3. در VS Code: `F5` برای Extension Development Host یا `vsce package` و نصب VSIX.

## ساختار

- `extension.js` نقطهٔ ورود
- `src/extension.ts` نمونهٔ TypeScript
- `package.json` contributes و activationEvents
