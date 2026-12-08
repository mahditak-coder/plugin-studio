// فعال‌سازی رفتار پنل کناری هنگام کلیک روی action.
if (typeof importScripts === 'function') {
  try { importScripts('polyfill.js'); } catch (e) { /* نادیده */ }
}
const ext = globalThis.extApi || (typeof browser !== 'undefined' ? browser : chrome);
if (ext.sidePanel?.setPanelBehavior) {
  ext.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch((e) => console.warn(e.message));
}
