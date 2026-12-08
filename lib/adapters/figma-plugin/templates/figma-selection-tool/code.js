// پردازش nodeهای انتخاب‌شده با اعتبارسنجی نام.
figma.showUI(__html__, { width: 360, height: 420, themeColors: true });
const send = () => {
  const items = figma.currentPage.selection.slice(0, 50).map((n) => ({ id: n.id, name: String(n.name).slice(0, 80), type: n.type }));
  figma.ui.postMessage({ type: 'selection', count: figma.currentPage.selection.length, items });
};
send();
figma.on('selectionchange', send);
figma.ui.onmessage = (msg) => {
  if (!msg || typeof msg.type !== 'string') return;
  if (msg.type === 'rename') {
    const name = String(msg.name || '').trim().slice(0, 60);
    if (!name) return;
    for (const node of figma.currentPage.selection) node.name = name;
    figma.notify(`نام ${figma.currentPage.selection.length} لایه تغییر کرد.`);
    figma.closePlugin();
  }
};
