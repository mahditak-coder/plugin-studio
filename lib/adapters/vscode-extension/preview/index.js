// استراتژی پیش‌نمایش VS Code: شبیه‌ساز داخلی محدود (webview/commands/sidebar/snippets/theme).
import path from 'node:path';
import { config } from '../../../config.js';

export const INSTALL = 'VS Code → Extensions → ... → Install from VSIX، یا F5 برای Extension Development Host';

const PAGES = new Set(['webview', 'commands', 'sidebar', 'snippets', 'theme']);

export function previewDescriptor(subtype) {
  if (subtype === 'vscode-webview') return { mode: 'simulator', page: 'webview' };
  if (subtype === 'vscode-sidebar') return { mode: 'simulator', page: 'sidebar' };
  if (subtype === 'vscode-command' || subtype === 'vscode-ai-assistant') return { mode: 'simulator', page: 'commands' };
  if (subtype === 'vscode-snippets') return { mode: 'simulator', page: 'snippets' };
  if (subtype === 'vscode-theme') return { mode: 'simulator', page: 'theme' };
  return { mode: 'blocked', reason: 'این subtype نیازمند Extension Host واقعی VS Code است و در شبیه‌ساز اجرا نمی‌شود.' };
}

export function readPreviewFiles(slug, listFiles, readFile) {
  const sourceFiles = {};
  for (const rel of listFiles(slug).filter((f) => /\.(js|ts|json|html|css)$/i.test(f) && !f.startsWith('out/'))) {
    sourceFiles[rel] = readFile(slug, rel, 200000);
  }
  return sourceFiles;
}

export function isValidPage(page) { return PAGES.has(page); }
export function simulatorNote() { return 'شبیه‌سازی داخلی، معادل اجرای افزونه در VS Code نیست.'; }
