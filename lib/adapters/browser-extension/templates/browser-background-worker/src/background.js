// background worker: ثبت listener در بالاترین سطح و نگه‌داشتن وضعیت در storage.
if (typeof importScripts === 'function') {
  try { importScripts('polyfill.js'); } catch (e) { /* در محیط بدون worker نادیده */ }
}
const ext = globalThis.extApi || (typeof browser !== 'undefined' ? browser : chrome);

ext.runtime.onInstalled.addListener(async () => {
  const { installs = 0 } = await ext.storage.local.get({ installs: 0 });
  await ext.storage.local.set({ installs: installs + 1, installedAt: Date.now() });
  console.info('Plugin Studio: نصب شد.');
});

ext.runtime.onStartup?.addListener(async () => {
  const data = await ext.storage.local.get({ installs: 0 });
  console.info('Plugin Studio: شروع مرورگر، نصب‌ها:', data.installs);
});
