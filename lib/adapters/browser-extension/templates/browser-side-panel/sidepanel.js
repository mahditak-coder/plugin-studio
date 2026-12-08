// پنل کناری: فیلتر امن فهرست با textContent.
const ext = globalThis.extApi;
const q = document.getElementById('q');
const list = document.getElementById('list');
let items = [];

async function load() {
  const data = await ext.storage.local.get({ saved: [] });
  items = Array.isArray(data.saved) ? data.saved.filter((x) => x && typeof x.url === 'string') : [];
  render();
}
function render() {
  const text = q.value.trim().toLowerCase();
  list.replaceChildren();
  for (const item of items.filter((x) => !text || x.url.toLowerCase().includes(text)).slice(0, 30)) {
    const li = document.createElement('li');
    li.textContent = item.url;
    list.appendChild(li);
  }
}
q.addEventListener('input', render);
load();
