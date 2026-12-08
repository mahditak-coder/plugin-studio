// مرتب‌سازی نام لایه‌ها و گروه‌بندی در frame جدید.
const sel = figma.currentPage.selection;
if (!sel.length) { figma.notify('لایه‌ای انتخاب نشده است.'); figma.closePlugin(); }
const parent = sel[0].parent;
const frame = figma.createFrame();
frame.name = 'Plugin Studio Group';
frame.resize(400, 300);
frame.x = sel[0].x;
parent.appendChild(frame);
for (const node of sel) {
  const name = String(node.name).trim().replace(/\s+/g, '-').toLowerCase().replace(/[^a-z0-9-_]/g, '').slice(0, 48);
  node.name = name || node.type.toLowerCase();
  frame.appendChild(node);
}
console.log(JSON.stringify({ grouped: sel.length, frame: frame.id }));
figma.notify(`${sel.length} لایه مرتب و گروه‌بندی شد.`);
figma.closePlugin();
