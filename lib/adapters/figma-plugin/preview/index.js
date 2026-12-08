// پیش‌نمایش Figma: UI در iframe با مدل انتخاب ساده؛ Widget BLOCKED.
export const INSTALL = 'Figma Desktop → Plugins → Development → Import plugin from manifest…';

export function previewDescriptor(subtype) {
  if (subtype === 'figma-widget-basic') return { mode: 'blocked', reason: 'Widget فقط در Widget Editor فیگما اجرا می‌شود و با iframe شبیه‌سازی معتبر نیست.' };
  if (subtype === 'figma-layer-manager') return { mode: 'simulator', page: 'code' };
  return { mode: 'simulator', page: 'ui' };
}
export function simulatorNote() { return 'شبیه‌سازی داخلی؛ API واقعی Figma فقط داخل Figma در دسترس است.'; }
