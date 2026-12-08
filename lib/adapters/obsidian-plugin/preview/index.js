// پیش‌نمایش Obsidian: شبیه‌ساز داخلی note/editor/sidebar/settings.
export const INSTALL = 'پوشه را در <vault>/.obsidian/plugins قرار دهید و در Community plugins فعال کنید.';

export function previewDescriptor(subtype) {
  if (subtype === 'obsidian-sidebar-view') return { mode: 'simulator', page: 'sidebar' };
  if (subtype === 'obsidian-editor-tool') return { mode: 'simulator', page: 'editor' };
  if (subtype === 'obsidian-ai-assistant') return { mode: 'simulator', page: 'settings' };
  return { mode: 'simulator', page: 'note' };
}
export function simulatorNote() { return 'شبیه‌سازی داخلی با vault مجازی در حافظه؛ معادل اجرای واقعی Obsidian نیست و هیچ فایلی نوشته نمی‌شود.'; }
