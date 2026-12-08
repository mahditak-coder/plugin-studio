// نمونهٔ TypeScript: منطق اصلی در code.js آماده است.
figma.showUI(__html__);
figma.ui.onmessage = (msg: { type?: string }) => {
  if (msg?.type === 'close') figma.closePlugin();
};
