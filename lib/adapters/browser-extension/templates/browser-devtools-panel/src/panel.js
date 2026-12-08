// پنل: خواندن امن storage و نمایش متنی.
const ext = globalThis.extApi;
const out = document.getElementById('out');
ext.storage.local.get(null).then((data) => {
  out.textContent = JSON.stringify(data, null, 2).slice(0, 4000) || '{}';
}).catch((e) => { out.textContent = 'خطا: ' + e.message; });
