// خروجی اطلاعات assetهای انتخاب‌شده به‌صورت متادیتا (خروجی واقعی فایل در Figma انجام می‌شود).
figma.showUI(__html__, { width: 360, height: 420, themeColors: true });
const sel = figma.currentPage.selection;
const data = sel.slice(0, 80).map((n) => ({ id: n.id, name: String(n.name).slice(0, 80), type: n.type, w: Math.round(n.width), h: Math.round(n.height) }));
figma.ui.postMessage({ type: 'assets', data });
figma.ui.onmessage = (msg) => {
  if (!msg || msg.type !== 'export') return;
  const ids = Array.isArray(msg.ids) ? msg.ids.filter((x) => typeof x === 'string').slice(0, 80) : [];
  const nodes = sel.filter((n) => ids.includes(n.id));
  for (const n of nodes) {
    if (!('exportAsync' in n)) continue;
    n.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: 1 } })
      .then((bytes) => figma.ui.postMessage({ type: 'exported', id: n.id, name: n.name, bytes: bytes.length }))
      .catch((e) => figma.ui.postMessage({ type: 'error', text: String(e.message).slice(0, 200) }));
  }
};
