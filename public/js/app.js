// نقطهٔ ورود: وصل کردن پوسته، برند، سلامت و تمام صفحات به بکاند واقعی.
import { S, $, api, setPage, renderNav, applyBrand, initStream, refreshProject } from './core.js';
import { mountSprite, icon } from './icons.js';
import { toast, openMoreMenu } from './ui.js';
import { refreshHealth, renderHealth } from './health.js';
import * as projects from './projects.js';
import * as build from './build.js';
import * as files from './files.js';
import * as preview from './preview.js';
import * as tests from './tests.js';
import * as output from './output.js';
import { renderInfo, renderProduct } from './info.js';
import { initConversation, openConversation } from './conversation.js';
import { renderHome, renderDelivery } from './home.js';
import { initKeyboardSafe } from './keyboard-safe.js';
import { initWizard } from './wizard.js';

function renderAll() {
  projects.render(); build.render(); files.render(); preview.render(); tests.render();
  output.render(); renderInfo(); renderHealth(); renderHome(); renderDelivery();
  $('active-project').textContent = S.project?.name || '—';
  $('project-menu-btn').disabled = !S.project;
}

async function boot() {
  initKeyboardSafe();
  mountSprite();
  $('nav-toggle').innerHTML = icon('menu');
  $('project-menu-btn').innerHTML = icon('more');
  renderNav();
  renderHome(); // اولین رنگ‌آمیزی حتی قبل از بارگذاری داده
  initStream();
  projects.initProjects(); build.initBuild(); files.initFiles(); preview.initPreview();
  tests.initTests(); output.initOutput(); initWizard();

  try { applyBrand(await api('/api/brand')); } catch {}
  await refreshHealth();
  await projects.load();
  if (S.slug) { await refreshProject(); if (!S.advanced) await openConversation(S.slug); }
  renderAll();

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-nav]');
    if (!b) return;
    e.preventDefault();
    if (b.dataset.nav === 'more') { openMoreMenu(); return; }
    setPage(b.dataset.nav);
    $('sidebar')?.classList.remove('open');
  });
  $('nav-toggle').addEventListener('click', () => $('sidebar').classList.toggle('open'));
  $('quick-run').addEventListener('click', () => { setPage('build'); setTimeout(() => $('chat-input').focus(), 60); });
  $('project-menu-btn').addEventListener('click', () => {
    if (S.slug) projects.projectMenu(S.slug); else toast('ابتدا یک پروژه بسازید', 'error');
  });

  window.addEventListener('ps-go', (e) => setPage(e.detail));
  window.addEventListener('ps-data', () => { renderAll(); renderProduct(); });
  window.addEventListener('ps-health', () => { build.render(); renderInfo(); renderHealth(); });
  window.addEventListener('ps-page', (e) => {
    if (e.detail.id === 'build') build.render();
    if (e.detail.id === 'files') files.render();
    if (e.detail.id === 'preview') preview.render();
    if (e.detail.id === 'tests') tests.render();
    if (e.detail.id === 'output') output.render();
    if (['settings', 'services', 'about'].includes(e.detail.id)) renderInfo();
    if (e.detail.id === 'product') renderProduct();
    if (e.detail.id === 'conversation' && S.slug) openConversation(S.slug);
    if (e.detail.id === 'home') renderHome();
    if (e.detail.id === 'delivery') renderDelivery();
  });
  window.addEventListener('ps-project', () => renderAll());
  window.addEventListener('ps-event', async (d) => {
    build.onEvent(d.detail);
    if (d.detail?.kind === 'done') { await refreshProject(); await refreshHealth(); renderAll(); }
  });
  setInterval(() => refreshHealth(), 15000);
}

boot().catch((e) => toast(e.message, 'error'));
