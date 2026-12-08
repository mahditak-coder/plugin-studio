// کاوشگر فایل: درخت real، جستوجو، نمایشگر تمامصفحه موبایل و کپی ایمن.
import { S, $, esc, icon, api } from './core.js';
import { toast } from './ui.js';
import { highlight } from './highlight.js';

let current = null;
const SENSITIVE = /(^|\/)\.env(\.|$)|(^|\/)\.git(\/|$)|chat\.json$|tests\.json$|project\.json$/i;

function iconFor(rel) {
  if (rel.endsWith('.php')) return 'code';
  if (rel.endsWith('.txt') || rel.endsWith('.md')) return 'file';
  if (rel.endsWith('.css')) return 'activity';
  return 'file';
}

export function renderTree() {
  const q = $('file-search').value.trim().toLowerCase();
  const files = S.files.filter((f) => !SENSITIVE.test(f) && (!q || f.toLowerCase().includes(q)));
  const host = $('file-tree');
  if (!files.length) {
    host.innerHTML = `<p class="hint">${S.project ? 'فایلی مطابق بیاب نشد.' : 'ابتدا یک پروژه بسازید.'}</p>`;
    return;
  }
  host.innerHTML = files.map((f) => `<button class="file-row ${current === f ? 'active' : ''}" data-file="${esc(f)}">${icon(iconFor(f))}<span class="path">${esc(f)}</span></button>`).join('');
  host.querySelectorAll('[data-file]').forEach((b) => b.addEventListener('click', () => open(b.dataset.file)));
}

export async function open(rel) {
  if (SENSITIVE.test(rel)) { toast('این فایل حساس است و در رابط نمایش داده نمیشود', 'error'); return; }
  try {
    const d = await api(`/api/projects/${encodeURIComponent(S.slug)}/file?path=${encodeURIComponent(rel)}`);
    current = rel;
    $('file-path').textContent = d.path;
    const lines = d.content.split(/\r?\n/);
    const ext = rel.split('.').pop().toLowerCase();
    $('file-lines').textContent = lines.map((_, i) => i + 1).join('\n');
    $('file-code').innerHTML = highlight(d.content, ext);
    $('copy-file').disabled = false;
    $('file-editor').classList.add('editor-full');
    renderTree();
  } catch (e) { toast(e.message, 'error'); }
}

export function render() {
  renderTree();
  $('files-notice').innerHTML = `<div class="row">${icon('shield')}<span class="hint">فایلهای واقعی روی دیسک. وضعیت modified/added/deleted و diff نیاز به اطلاعات Git دارند که در نسخهٔ حاضر وجود ندارند؛ بنابراین نمایش داده نمیشوند.</span></div>`;
  if (!current) {
    $('file-path').textContent = '—';
    $('file-lines').textContent = '1';
    $('file-code').textContent = '';
    $('copy-file').disabled = true;
  }
}

export function initFiles() {
  $('file-search').addEventListener('input', renderTree);
  $('copy-file').innerHTML = icon('copy');
  $('copy-file').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('file-code').textContent); toast('کد کپی شد', 'success'); }
    catch { toast('دسترسی به کلیپبورد میسر نشد', 'error'); }
  });
  $('back-files').innerHTML = icon('close');
  $('back-files').addEventListener('click', () => $('file-editor').classList.remove('editor-full'));
}
