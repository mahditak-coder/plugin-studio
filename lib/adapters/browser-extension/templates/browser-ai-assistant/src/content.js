// content script تزریق‌شده با scripting: فقط انتخاب متن را می‌خواند؛ هرگز به کلید دسترسی ندارد.
(() => {
  const selected = String(window.getSelection() || '').slice(0, 4000);
  return selected;
})();
