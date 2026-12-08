// کلید فقط اینجا نوشته می‌شود؛ همیشه ماسک نمایش داده می‌شود.
const ext = globalThis.extApi;
const key = document.getElementById('key');
const model = document.getElementById('model');
const status = document.getElementById('status');

function mask(v) { return v ? '•'.repeat(Math.max(0, v.length - 4)) + v.slice(-4) : ''; }

async function load() {
  const data = await ext.storage.local.get({ apiKey: '', model: 'gpt-4o-mini' });
  key.value = mask(String(data.apiKey || ''));
  key.dataset.masked = key.value ? '1' : '';
  model.value = String(data.model || 'gpt-4o-mini');
}

document.getElementById('save').addEventListener('click', async () => {
  const current = await ext.storage.local.get({ apiKey: '' });
  const raw = key.value.trim();
  const apiKey = !raw || key.dataset.masked === '1' ? String(current.apiKey || '') : raw;
  const cleanModel = model.value.trim().replace(/[^A-Za-z0-9._:-]/g, '').slice(0, 80) || 'gpt-4o-mini';
  await ext.storage.local.set({ apiKey, model: cleanModel });
  key.value = mask(apiKey);
  key.dataset.masked = apiKey ? '1' : '';
  status.textContent = 'ذخیره شد.';
});

load();
