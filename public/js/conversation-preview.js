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
    // وردپرس/ووکامرس: بدون Playground زندهٔ متصل، صادقانه شبیه‌سازی برچسب می‌خوریم.
    host.innerHTML = `<div class="preview-placeholder">
      <div class="card-title">پیش‌نمایش وردپرس (شبیه‌سازی)</div>
      ${preview.shortcode ? `<p>شورت‌کد: <code dir="ltr">${esc(preview.shortcode)}</code></p>` : ''}
      ${preview.fileName ? `<p class="hint">فایل نصب: <span dir="ltr">${esc(preview.fileName)}</span>${preview.bytes ? ` (${Math.round(preview.bytes / 1024)} KB)` : ''}</p>` : ''}
      <p class="hint">این پیش‌نمایش شبیه‌سازی است؛ اجرای واقعی وردپرس هنوز در این صفحه تأیید نشده است. برای اجرای واقعی، فایل نصب را در یک محیط وردپرس فعال کن.</p>
      <button class="btn btn-sm" data-act="download">دانلود فایل نصب</button>
    </div>`;
  } catch (e) {
    host.innerHTML = `<div class="log-box">خطای نمایش پیش‌نمایش: ${esc(e.message)}</div>`;
  }
}
export function unmountPreview(host) { if (host) host.innerHTML = ''; }
