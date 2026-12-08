// استراتژی پیش‌نمایش: فقط شبیه‌ساز داخلی؛ نصب واقعی در مرورگر ممکن نیست.
import { getSubtype } from '../subtypes.js';

export const INSTALL = {
  chrome: 'chrome://extensions → Developer mode → Load unpacked',
  edge: 'edge://extensions → Developer mode → Load unpacked',
  firefox: 'about:debugging#/runtime/this-firefox → Load Temporary Add-on → manifest.json',
};

// نوع شبیه‌سازی: popup/options/content/background در iframe قابل اجراست؛ بقیه BLOCKED.
export function previewDescriptor(subtypeId) {
  const st = getSubtype(subtypeId);
  if (!st) return { mode: 'blocked', reason: 'subtype ناشناخته است' };
  return { ...st.preview };
}

export function installInstructions(browsers = ['chrome']) {
  return browsers.map((b) => ({ browser: b, command: INSTALL[b] || '' }));
}
