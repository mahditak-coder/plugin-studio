// کیبورد موبایل نباید دکمهٔ ارسال یا ورودی را بپوشاند.
// از visualViewport واقعی استفاده میکنیم، نه تخمین؛ اگر مرورگر پشتیبانی نکند، هیچ تغییری اعمال نمیشود.
export function initKeyboardSafe() {
  const vv = typeof window !== 'undefined' && window.visualViewport;
  if (!vv) return;
  let raf = 0;
  const apply = () => {
    raf = 0;
    const overlap = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    document.documentElement.style.setProperty('--kb', `${Math.round(overlap)}px`);
    document.body.classList.toggle('kb-open', overlap > 120);
  };
  const schedule = () => { if (!raf) raf = requestAnimationFrame(apply); };
  vv.addEventListener('resize', schedule);
  vv.addEventListener('scroll', schedule);
  apply();
}
