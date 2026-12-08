// binding userscript: GM_xmlhttpRequest و GM_setValue.
import { userscriptInline } from '../snippets/userscript.js';

export default {
  id: 'userscript', platform: 'userscript',
  keyStore: 'GM_setValue (مرورگر کاربر)',
  files() { return []; },
  inject(ctx) {
    const rel = ctx.files.find((f) => f.endsWith('.user.js'));
    if (!rel) return [];
    const meta = `// @grant GM_xmlhttpRequest\n// @grant GM_setValue\n// @grant GM_getValue\n// @connect ${ctx.provider.host}\n// ==/UserScript==\n${userscriptInline}`;
    return [{ rel, mode: 'replace', find: '// ==/UserScript==', content: meta }];
  },
  manifestFiles() { return []; },
  readmeFiles() { return ['README.md']; },
  readme(ctx) { return `## حریم خصوصی هوش مصنوعی\nکلید در GM_setValue مرورگر ذخیره می‌شود و متن فقط پس از اقدام شما به ${ctx.provider.host} ارسال می‌شود.`; },
  keyPatterns() { return [/GM_setValue/, /GM_getValue/]; },
  forbiddenLayers() { return []; },
  hostCheck(ctx) {
    const rel = ctx.files.find((f) => f.endsWith('.user.js'));
    const ok = rel ? ctx.read(rel).includes(`@connect ${ctx.provider.host}`) : false;
    return { ok, detail: ok ? ctx.provider.host : 'metadata @connect ندارد' };
  },
  permissions(ctx) { return [{ name: `@connect ${ctx.provider.host}`, reason: 'درخواست AI از userscript' }]; },
};
