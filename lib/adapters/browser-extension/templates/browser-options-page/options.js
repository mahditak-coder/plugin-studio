// ذخیره و بازیابی تنظیمات؛ مقادیر قبل از استفاده اعتبارسنجی می‌شوند.
const ext = globalThis.extApi;
const DEFAULTS = { theme: 'dark', size: 14, sync: false };
const el = (id) => document.getElementById(id);

function area(sync) { return sync ? ext.storage.sync : ext.storage.local; }

async function load() {
  const local = await ext.storage.local.get(DEFAULTS);
  el('theme').value = local.theme === 'light' ? 'light' : 'dark';
  const size = Number(local.size);
  el('size').value = Number.isFinite(size) ? Math.min(24, Math.max(10, size)) : DEFAULTS.size;
  el('sync').checked = local.sync === true;
}

el('save').addEventListener('click', async () => {
  const sync = el('sync').checked;
  const size = Math.min(24, Math.max(10, Number(el('size').value) || DEFAULTS.size));
  const data = { theme: el('theme').value === 'light' ? 'light' : 'dark', size, sync };
  await area(sync).set(data);
  await ext.storage.local.set(data);
  el('status').textContent = sync ? 'ذخیره شد (storage.sync).' : 'ذخیره شد (storage.local).';
});

el('reset').addEventListener('click', async () => {
  await ext.storage.local.set(DEFAULTS);
  await ext.storage.sync.remove(['theme', 'size', 'sync']);
  await load();
  el('status').textContent = 'به پیش‌فرض بازگشت.';
});

load();
