// منطق popup: فقط storage و رندر امن با textContent.
const ext = globalThis.extApi;
const note = document.getElementById('note');
const status = document.getElementById('status');
const count = document.getElementById('count');

async function load() {
  const data = await ext.storage.local.get({ note: '' });
  note.value = typeof data.note === 'string' ? data.note : '';
  count.textContent = `طول: ${note.value.length} نویسه`;
}

document.getElementById('save').addEventListener('click', async () => {
  await ext.storage.local.set({ note: note.value.trim() });
  status.textContent = 'ذخیره شد.';
  count.textContent = `طول: ${note.value.length} نویسه`;
});

document.getElementById('clear').addEventListener('click', async () => {
  note.value = '';
  await ext.storage.local.set({ note: '' });
  status.textContent = 'پاک شد.';
  count.textContent = 'طول: 0 نویسه';
});

load();
