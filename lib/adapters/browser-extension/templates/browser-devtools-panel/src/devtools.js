// ایجاد پنل سفارشی در DevTools.
const ext = globalThis.extApi;
ext.devtools?.panels?.create?.('Plugin Studio', 'assets/icon-48.png', 'panel.html', () => {
  console.info('Plugin Studio: پنل DevTools ساخته شد.');
});
