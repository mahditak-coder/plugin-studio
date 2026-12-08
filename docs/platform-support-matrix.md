# ماتریس پشتیبانی پلتفرم‌ها

وضعیت‌ها فقط از این مقادیر استفاده می‌کنند: **SUPPORTED**, **PARTIAL**, **BLOCKED**, **NOT_IMPLEMENTED**.

- **Generate** در همهٔ ردیف‌ها به موتور OpenCode وابسته است؛ اگر سهمیهٔ مدل تمام باشد با خطای واقعی FAIL می‌شود (نه پاسخ ساختگی).
- **Preview** برای پلتفرم‌های غیروردپرسی شبیه‌ساز داخلی است، نه اجرای واقعی.
- **Publish target** یعنی مقصد تعریف و metadata آماده است؛ انتشار خودکار بدون تأیید انجام نمی‌شود.

| Platform | Subtype | Scaffold | Generate | Validate | Test | Preview | Package | Publish target | Status |
|---|---|---|---|---|---|---|---|---|---|
| WordPress | wordpress-basic | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | Playground | SUPPORTED | GitHub | SUPPORTED |
| WordPress | wordpress-settings-plugin | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | Playground | SUPPORTED | GitHub | SUPPORTED |
| WordPress | wordpress-admin-tool | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | Playground | SUPPORTED | GitHub | SUPPORTED |
| WordPress | wordpress-api-integration | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | Playground | SUPPORTED | GitHub | SUPPORTED |
| WordPress | wordpress-ai-plugin | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | Playground | SUPPORTED | GitHub | PARTIAL |
| WordPress | gutenberg-block-basic | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | Playground | SUPPORTED | GitHub | SUPPORTED |
| WooCommerce | woocommerce-basic | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | Playground (WC install) | SUPPORTED | GitHub | PARTIAL |
| WooCommerce | woocommerce-discount | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | Playground (WC install) | SUPPORTED | GitHub | PARTIAL |
| WooCommerce | woocommerce-checkout | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | Playground (WC install) | SUPPORTED | GitHub | PARTIAL |
| WooCommerce | woocommerce-product-fields | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | Playground (WC install) | SUPPORTED | GitHub | PARTIAL |
| WooCommerce | woocommerce-order-tool | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | Playground (WC install) | SUPPORTED | GitHub | PARTIAL |
| WooCommerce | woocommerce-email-notification | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | Playground (WC install) | SUPPORTED | GitHub | PARTIAL |
| Browser | browser-popup-basic | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | شبیه‌ساز | SUPPORTED | Chrome Web Store / AMO | PARTIAL |
| Browser | browser-content-script | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | شبیه‌ساز | SUPPORTED | Chrome Web Store / AMO | PARTIAL |
| Browser | browser-background-worker | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | شبیه‌ساز | SUPPORTED | Chrome Web Store / AMO | PARTIAL |
| Browser | browser-context-menu | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | شبیه‌ساز | SUPPORTED | Chrome Web Store / AMO | PARTIAL |
| Browser | browser-options-page | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | شبیه‌ساز | SUPPORTED | Chrome Web Store / AMO | PARTIAL |
| Browser | browser-side-panel | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | BLOCKED | SUPPORTED | Chrome Web Store | PARTIAL |
| Browser | browser-devtools-panel | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | BLOCKED | SUPPORTED | Chrome Web Store / AMO | PARTIAL |
| Browser | browser-ai-assistant | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | شبیه‌ساز | SUPPORTED | Chrome Web Store / AMO | PARTIAL |
| Browser | userscript-basic | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | BLOCKED | SUPPORTED | Greasy Fork (دستی) | PARTIAL |
| VS Code | vscode-command | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | شبیه‌ساز | SUPPORTED | VS Marketplace / Open VSX | PARTIAL |
| VS Code | vscode-sidebar | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | شبیه‌ساز | SUPPORTED | VS Marketplace / Open VSX | PARTIAL |
| VS Code | vscode-webview | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | شبیه‌ساز | SUPPORTED | VS Marketplace / Open VSX | PARTIAL |
| VS Code | vscode-language-tools | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | BLOCKED | SUPPORTED | VS Marketplace / Open VSX | PARTIAL |
| VS Code | vscode-snippets | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | شبیه‌ساز | SUPPORTED | VS Marketplace / Open VSX | PARTIAL |
| VS Code | vscode-theme | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | شبیه‌ساز | SUPPORTED | VS Marketplace / Open VSX | PARTIAL |
| VS Code | vscode-ai-assistant | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | شبیه‌ساز | SUPPORTED | VS Marketplace / Open VSX | PARTIAL |
| VS Code | vscode-workspace-tool | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | BLOCKED | SUPPORTED | VS Marketplace / Open VSX | PARTIAL |
| Obsidian | obsidian-command | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | شبیه‌ساز | SUPPORTED | Obsidian Community | PARTIAL |
| Obsidian | obsidian-editor-tool | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | شبیه‌ساز | SUPPORTED | Obsidian Community | PARTIAL |
| Obsidian | obsidian-sidebar-view | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | شبیه‌ساز | SUPPORTED | Obsidian Community | PARTIAL |
| Obsidian | obsidian-note-processor | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | شبیه‌ساز | SUPPORTED | Obsidian Community | PARTIAL |
| Obsidian | obsidian-daily-note-tool | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | شبیه‌ساز | SUPPORTED | Obsidian Community | PARTIAL |
| Obsidian | obsidian-knowledge-tool | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | شبیه‌ساز | SUPPORTED | Obsidian Community | PARTIAL |
| Obsidian | obsidian-ai-assistant | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | شبیه‌ساز | SUPPORTED | Obsidian Community | PARTIAL |
| Figma | figma-selection-tool | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | شبیه‌ساز UI | SUPPORTED | Figma Community | PARTIAL |
| Figma | figma-layer-manager | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | شبیه‌ساز کد | SUPPORTED | Figma Community | PARTIAL |
| Figma | figma-content-generator | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | شبیه‌ساز UI | SUPPORTED | Figma Community | PARTIAL |
| Figma | figma-design-token-tool | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | شبیه‌ساز UI | SUPPORTED | Figma Community | PARTIAL |
| Figma | figma-export-tool | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | شبیه‌ساز UI | SUPPORTED | Figma Community | PARTIAL |
| Figma | figma-widget-basic | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | BLOCKED | BLOCKED (build) | Figma Community | PARTIAL |
| Figma | figma-ai-assistant | SUPPORTED | SUPPORTED | SUPPORTED | SUPPORTED | شبیه‌ساز UI | SUPPORTED | Figma Community | PARTIAL |

## چرا PARTIAL و نه SUPPORTED؟

- اجرای واقعی افزونه در مرورگر، VS Code، Obsidian یا Figma در محیط Termux ممکن نیست؛ فقط scaffold/validator/test/package تست شده‌اند.
- `tsc`، `esbuild` و `vsce` در این محیط نصب نیستند؛ بررسی TypeScript و VSIX رسمی با وضعیت **BLOCKED** ثبت می‌شود.
- پیش‌نمایش‌ها شبیه‌ساز داخلی‌اند و معادل نصب واقعی نیستند.
- انتشار در بازارگاه‌ها نیازمند حساب و تأیید دستی است؛ هیچ انتشار خودکاری انجام نمی‌شود.
