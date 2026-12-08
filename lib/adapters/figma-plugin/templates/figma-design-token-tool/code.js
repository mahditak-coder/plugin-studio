// استخراج tokenهای رنگ و تایپوگرافی از انتخاب.
figma.showUI(__html__, { width: 380, height: 460, themeColors: true });
function tokens() {
  const colors = new Map(), typography = new Map();
  for (const node of figma.currentPage.selection) {
    if ('fills' in node && Array.isArray(node.fills)) {
      for (const f of node.fills) if (f.type === 'SOLID') colors.set(rgbToHex(f.color), { hex: rgbToHex(f.color), opacity: f.opacity ?? 1 });
    }
    if (node.type === 'TEXT') typography.set(`${node.fontName.family}/${node.fontSize}`, { family: node.fontName.family, size: node.fontSize });
  }
  return { colors: [...colors.values()], typography: [...typography.values()], selection: figma.currentPage.selection.length };
}
function rgbToHex(c) { const h = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0'); return '#' + h(c.r) + h(c.g) + h(c.b); }
figma.ui.postMessage({ type: 'tokens', data: tokens() });
figma.ui.onmessage = (msg) => {
  if (!msg || msg.type !== 'refresh') return;
  figma.ui.postMessage({ type: 'tokens', data: tokens() });
};
