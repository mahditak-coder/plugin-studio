// binding Figma: کلید در clientStorage، UI پیام‌دار، networkAccess حداقلی.
import { figmaInline, figmaUi } from '../snippets/figma.js';

export default {
  id: 'figma', platform: 'figma',
  keyStore: 'figma.clientStorage (فقط main thread)',
  files(ctx) {
    if (ctx.has('ui.html')) return [];
    return [{ rel: 'ai-ui.html', content: `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"></head><body>${figmaUi}</body></html>` }];
  },
  inject(ctx) {
    const out = [{ rel: 'code.js', mode: 'append', content: figmaInline }];
    if (ctx.has('ui.html')) out.push({ rel: 'ui.html', mode: 'append', content: figmaUi });
    return out;
  },
  manifestFiles() { return ['manifest.json']; },
  manifestPatch(ctx, m) {
    m.networkAccess = m.networkAccess || { allowedDomains: [] };
    m.networkAccess.allowedDomains = [...new Set([...(m.networkAccess.allowedDomains || []).filter((d) => d !== 'none'), ctx.provider.host])];
    if (!m.ui) m.ui = 'ai-ui.html';
    return m;
  },
  readmeFiles() { return ['README.md']; },
  readme(ctx) { return `## حریم خصوصی هوش مصنوعی\nکلید در clientStorage است و فقط nodeهای انتخاب‌شده پس از تأیید شما به ${ctx.provider.host} ارسال می‌شوند.`; },
  keyPatterns() { return [/clientStorage/]; },
  forbiddenLayers(ctx) {
    const bad = [];
    for (const rel of ctx.files.filter((f) => /ui.*\.html$/i.test(f))) {
      const src = ctx.read(rel);
      if (/clientStorage|localStorage\s*\.|api[_-]?key/i.test(src)) bad.push({ rel, src, reason: 'کلید در UI thread فیگما' });
    }
    return bad;
  },
  hostCheck(ctx) {
    const m = JSON.parse(ctx.read('manifest.json'));
    const domains = m.networkAccess?.allowedDomains || [];
    const ok = domains.includes(ctx.provider.host);
    return { ok, detail: ok ? ctx.provider.host : `networkAccess ندارد: ${ctx.provider.host}` };
  },
  permissions(ctx) { return [{ name: `networkAccess: ${ctx.provider.host}`, reason: 'درخواست AI از main thread' }]; },
};
