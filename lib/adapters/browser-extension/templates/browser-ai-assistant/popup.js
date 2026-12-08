// popup: خواندن متن انتخاب‌شده با scripting و ارسال به background؛ هیچ کلیدی اینجا نیست.
const ext = globalThis.extApi;
const text = document.getElementById('text');
const status = document.getElementById('status');

document.getElementById('grab').addEventListener('click', async () => {
  try {
    const [tab] = await ext.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) throw new Error('تب فعال یافت نشد');
    const results = await ext.scripting.executeScript({ target: { tabId: tab.id }, func: () => String(window.getSelection() || '') });
    text.value = typeof results?.[0]?.result === 'string' ? results[0].result.slice(0, 4000) : '';
    status.textContent = text.value ? 'متن انتخاب‌شده گرفته شد.' : 'متنی انتخاب نشده بود.';
  } catch (e) { status.textContent = 'خطا: ' + e.message; }
});

document.getElementById('go').addEventListener('click', async () => {
  const value = text.value.trim();
  if (!value) { status.textContent = 'متنی وارد کنید.'; return; }
  status.textContent = 'در حال ارسال…';
  try {
    const r = await ext.runtime.sendMessage({ type: 'summarize', text: value });
    status.textContent = r?.ok ? r.summary : 'خطا: ' + (r?.error || 'پاسخی دریافت نشد');
  } catch (e) { status.textContent = 'خطا: ' + e.message; }
});

document.getElementById('open-options').addEventListener('click', (e) => {
  e.preventDefault();
  ext.runtime.openOptionsPage?.();
});
