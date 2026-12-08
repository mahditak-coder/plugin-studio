// content script: تغییر DOM با textContent/createElement، بدون innerHTML.
const ext = globalThis.extApi;

async function apply() {
  const { hideAds = true } = await ext.storage.local.get({ hideAds: true });
  if (!hideAds) return;
  for (const node of document.querySelectorAll('.ad-banner, [data-ad]')) {
    if (node instanceof HTMLElement) node.style.display = 'none';
  }
  const badge = document.createElement('div');
  badge.className = 'ps-hidden-badge';
  badge.textContent = 'Plugin Studio: عناصر مزاحم پنهان شد.';
  document.body.appendChild(badge);
}

apply().catch((err) => console.warn('Plugin Studio:', err.message));
