// منوی راست‌کلیک: لینک یا صفحهٔ جاری را در فهرست ذخیره می‌کند.
if (typeof importScripts === 'function') {
  try { importScripts('polyfill.js'); } catch (e) { /* نادیده */ }
}
const ext = globalThis.extApi || (typeof browser !== 'undefined' ? browser : chrome);
const MENU_ID = 'plugin-studio-save-link';
const MAX_ITEMS = 50;

ext.runtime.onInstalled.addListener(() => {
  ext.contextMenus.create({ id: MENU_ID, title: 'ذخیره در Plugin Studio', contexts: ['link', 'page'] });
});

ext.contextMenus.onClicked.addListener(async (info) => {
  if (info.menuItemId !== MENU_ID) return;
  const url = typeof info.linkUrl === 'string' ? info.linkUrl : info.pageUrl;
  if (!url || !/^https?:\/\//i.test(url)) return;
  const { saved = [] } = await ext.storage.local.get({ saved: [] });
  const list = Array.isArray(saved) ? saved : [];
  list.unshift({ url, title: String(info.selectionText || ''), at: Date.now() });
  await ext.storage.local.set({ saved: list.slice(0, MAX_ITEMS) });
  console.info('Plugin Studio: ذخیره شد', url);
});
