// تولید متن نمونه با اعتبارسنجی ورودی UI.
figma.showUI(__html__, { width: 340, height: 300, themeColors: true });
figma.ui.onmessage = (msg) => {
  if (!msg || msg.type !== 'create' || typeof msg.text !== 'string') return;
  const text = msg.text.trim().slice(0, 500);
  if (!text) return;
  const node = figma.createText();
  node.characters = text;
  node.x = Math.round(figma.viewport.center.x);
  node.y = Math.round(figma.viewport.center.y);
  figma.currentPage.selection = [node];
  figma.closePlugin();
};
