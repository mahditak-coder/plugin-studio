// تب فایلها: درخت فایل و خواندن کد (همیشه LTR و ایمن).
import { S, $, esc, api, toast, empty, enable } from './core.js';

export function render() {
  const tree = $('file-tree');
  if (!S.files?.length) {
    empty(tree, S.project ? 'هیچ فایلی یافت نشد.' : 'ابتدا یک پروژه بسازید.');
    $('file-path').textContent = '—';
    $('file-code').querySelector('code').textContent = '';
    return;
  }
  tree.innerHTML = S.files.map((f) => `<div class="item file-item" data-path="${esc(f)}"><div class="meta" dir="ltr">${esc(f)}</div></div>`).join('');
  tree.querySelectorAll('.file-item').forEach((el) => el.addEventListener('click', () => open(el.dataset.path)));
}

export async function open(rel) {
  try {
    const d = await api(`/api/projects/${encodeURIComponent(S.slug)}/file?path=${encodeURIComponent(rel)}`);
    $('file-path').textContent = d.path;
    $('file-code').querySelector('code').textContent = d.content;
  } catch (e) { toast(e.message, true); }
}

export function onProject() {
  render();
  const on = !!S.project;
  $('files-why').textContent = on ? 'علت غیرفعال بودن: هیچکدام — فایلها قابل خواندن هستند.' : 'علت غیرفعال بودن: ابتدا یک پروژه بسازید.';
}

export function initFiles() {}
