// binding Obsidian: کلید در settings و requestUrl رسمی.
import { obsidianRegister } from '../snippets/obsidian.js';

export default {
  id: 'obsidian', platform: 'obsidian',
  keyStore: 'data.json افزونه (settings) با نمایش ماسک‌شده',
  files() { return [{ rel: 'ai/register.js', content: obsidianRegister }]; },
  inject() {
    return [{ rel: 'main.js', mode: 'append', content: `\n;(function () {\n  const Base = module.exports;\n  module.exports = class extends Base {\n    async onload() {\n      await super.onload();\n      require('./ai/register')(this);\n    }\n  };\n})();\n` }];
  },
  manifestFiles() { return []; },
  readmeFiles() { return ['README.md']; },
  readme(ctx) { return `## حریم خصوصی هوش مصنوعی\nکلید در تنظیمات افزونه (ماسک‌شده) است و یادداشت فقط با تأیید شما به ${ctx.provider.host} ارسال می‌شود.`; },
  keyPatterns() { return [/loadData|saveData/, /apiKey/]; },
  forbiddenLayers() { return []; },
  hostCheck() { return { ok: true, detail: 'درخواست با requestUrl رسمی Obsidian.' }; },
  permissions() { return [{ name: 'requestUrl', reason: 'درخواست AI' }]; },
};
