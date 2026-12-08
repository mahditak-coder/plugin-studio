// binding افزونهٔ مرورگر: کلید فقط در background و storage.
import { browserBackground, browserOptionsHtml, browserOptionsJs } from '../snippets/browser.js';

export default {
  id: 'browser-extension', platform: 'browser-extension',
  keyStore: 'storage.local فقط در background/service worker',
  files() {
    return [
      { rel: 'src/ai-client.js', content: browserBackground },
      { rel: 'ai-options.html', content: browserOptionsHtml },
      { rel: 'ai-options.js', content: browserOptionsJs },
    ];
  },
  inject(ctx) {
    const m = JSON.parse(ctx.read('manifest.json'));
    const worker = m.background?.service_worker;
    return worker ? [{ rel: worker, mode: 'append', content: "\nif (typeof importScripts === 'function') { try { importScripts('ai-client.js'); } catch (e) { console.warn(e); } }\n" }] : [];
  },
  manifestFiles(ctx) { return ctx.files.filter((f) => f === 'manifest.json' || /^manifests\/manifest\.(chrome|edge|firefox)\.json$/.test(f)); },
  manifestPatch(ctx, m, rel) {
    m.permissions = [...new Set([...(m.permissions || []), 'storage', 'contextMenus'])];
    m.host_permissions = [...new Set([...(m.host_permissions || []), ctx.provider.host])];
    if (!m.background) m.background = rel.includes('firefox') ? { scripts: ['src/ai-client.js'] } : { service_worker: 'src/ai-client.js' };
    else if (rel.includes('firefox') && Array.isArray(m.background.scripts)) m.background.scripts = [...new Set([...m.background.scripts, 'src/ai-client.js'])];
    if (!m.options_ui) m.options_ui = { page: 'ai-options.html', open_in_tab: true };
    return m;
  },
  readmeFiles() { return ['README.md']; },
  readme(ctx) { return `## حریم خصوصی هوش مصنوعی\nمتن انتخابی فقط پس از اقدام کاربر به ${ctx.provider.host} ارسال می‌شود. کلید در storage.local مرورگر است و content script به آن دسترسی ندارد.`; },
  keyPatterns() { return [/storage\.local/, /psApiKey/]; },
  forbiddenLayers(ctx) {
    const m = JSON.parse(ctx.read('manifest.json'));
    const scripts = (m.content_scripts || []).flatMap((c) => c.js || []);
    const bad = [];
    for (const rel of scripts) {
      if (!ctx.has(rel)) continue;
      const src = ctx.read(rel);
      if (/psApiKey|psEndpoint|psModel|api[_-]?key|Authorization|Bearer|storage\.local\.get\s*\(\s*(null|\))/i.test(src)) bad.push({ rel, src, reason: 'کلید AI در content script' });
    }
    return bad;
  },
  hostCheck(ctx) {
    const m = JSON.parse(ctx.read('manifest.json'));
    const ok = (m.host_permissions || []).includes(ctx.provider.host);
    return { ok, detail: ok ? ctx.provider.host : `host_permissions ندارد: ${ctx.provider.host}` };
  },
  permissions(ctx) { return [{ name: 'host_permissions: ' + ctx.provider.host, reason: 'درخواست به provider از background' }]; },
};
