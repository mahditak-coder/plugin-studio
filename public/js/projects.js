// تب پروژهها: ساخت، فهرست و انتخاب پروژه.
import { S, $, esc, api, toast, empty, badges, enable } from './core.js';

function render() {
  const list = $('project-list');
  if (!S.projects.length) {
    empty(list, 'هیچ پروژهای وجود ندارد. با فرم بالا اولین افزونه را بسازید.');
    return;
  }
  list.innerHTML = S.projects.map((p) => `
    <div class="item ${p.slug === S.slug ? 'selected' : ''}" data-slug="${esc(p.slug)}">
      <div>${esc(p.name)}</div>
      <div class="meta" dir="ltr">${esc(p.slug)} · ${esc(p.createdAt || '')}</div>
    </div>`).join('');
  list.querySelectorAll('.item').forEach((el) => el.addEventListener('click', () => select(el.dataset.slug)));
}

export async function bootstrap() {
  try {
    const d = await api('/api/bootstrap');
    S.projects = d.projects || [];
    S.engine = d.engine || null;
    S.model = d.model || '';
    S.models = d.models || [];
    S.busy = !!d.busy;
    S.gh = d.github || null;
    S.runtime = d.runtime || null;
    S.playground = d.playground || null;
    render();
    badges();
    if (!S.slug && S.projects.length) await select(S.projects[0].slug);
  } catch (e) {
    toast(e.message, true);
    empty($('project-list'), `خطا: ${e.message}`);
  }
}

export async function select(slug) {
  try {
    const d = await api(`/api/projects/${encodeURIComponent(slug)}`);
    S.slug = slug;
    S.project = d.project;
    S.files = d.files || [];
    S.chat = d.chat || [];
    S.report = d.report || null;
    render();
    badges();
    window.dispatchEvent(new CustomEvent('ps-project', { detail: { slug } }));
  } catch (e) { toast(e.message, true); }
}

export async function create(e) {
  e.preventDefault();
  const btn = $('create-btn');
  enable('create-btn', false, 'در حال ساخت');
  btn.textContent = 'در حال ساخت…';
  try {
    const d = await api('/api/projects/create', {
      method: 'POST',
      body: { slug: $('project-slug').value.trim(), name: $('project-name').value.trim(), type: 'wordpress' },
    });
    toast(`پروژه ساخته شد (${d.files.length} فایل)`);
    $('create-form').reset();
    await bootstrap();
    await select(d.project.slug);
  } catch (err) { toast(err.message, true); }
  finally { enable('create-btn', true); btn.textContent = 'ساخت پروژه'; }
}

export function initProjects() {
  $('create-form').addEventListener('submit', create);
}
