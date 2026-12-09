// Preview Host: استراتژی پیش‌نمایش Adapter را تشخیص و ماژول موجود را داخل کارت چت مونت می‌کند.
import { S, esc } from './core.js';
import { mountSimulator } from './simulator.js';
import { mountDevSim } from './devsim.js';
import { mountTerminal } from './terminal.js';
import { mountBotSim } from './botsim.js';

export function mountPreview(host, preview) {
  if (!host || !preview) return;
  try {
    const family = preview.family;
    if (family === 'browser') return mountSimulator(host, preview);
    if (family === 'dev-tooling') return mountTerminal(host, preview);
    if (family === 'messaging-bot') { S.preview = preview; return mountBotSim(host); }
    if (family === 'vscode' || family === 'obsidian' || family === 'figma') return mountDevSim(host, preview);
    host.innerHTML = `<div class="preview-placeholder"><div><h3 class="card-title">پیش‌نمایش این نوع در چت ساده نیست</h3>
      <p class="hint">پیش‌نمایش وردپرس در صفحهٔ پیش‌نمایش حالت پیش‌رفته باز می‌شود.</p></div></div>`;
  } catch (e) {
    host.innerHTML = `<div class="log-box">خطای نمایش پیش‌نمایش: ${esc(e.message)}</div>`;
  }
}
export function unmountPreview(host) { if (host) host.innerHTML = ''; }
