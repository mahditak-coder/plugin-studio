// binding وردپرس/ووکامرس: AI سمت سرور با option یا ثابت wp-config.
import { wordpressBootstrap } from '../snippets/wordpress.js';

export default {
  id: 'wordpress', platform: 'wordpress',
  keyStore: 'option {{PREFIX}}ai_settings (اولویت با ثابت {{PREFIX}}AI_API_KEY در wp-config.php)',
  files() { return [{ rel: 'includes/ai-bootstrap.php', content: wordpressBootstrap }]; },
  inject() { return [{ rel: 'plugin.php', mode: 'append', content: "\nrequire_once __DIR__ . '/includes/ai-bootstrap.php';\n" }]; },
  manifestFiles() { return []; },
  readmeFiles() { return ['readme.txt']; },
  readme(ctx) { return `== حریم خصوصی هوش مصنوعی ==\nمتن انتخابی فقط پس از اقدام کاربر به ${ctx.provider.host} ارسال می‌شود. کلید API در option یا ثابت wp-config.php نگهداری می‌شود و در لاگ نوشته نمی‌شود.`; },
  keyPatterns() { return [/get_option\s*\(\s*['"][a-z0-9_]+ai_settings/i, /defined\s*\(\s*['"][A-Z0-9_]+AI_API_KEY/i]; },
  forbiddenLayers(ctx) {
    const bad = [];
    for (const rel of ctx.files.filter((f) => f.endsWith('.js'))) {
      const src = ctx.read(rel);
      if (/api[_-]?key|Bearer\s+[A-Za-z0-9._-]{12,}/i.test(src)) bad.push({ rel, src, reason: 'کلید در JS سمت کاربر' });
    }
    return bad;
  },
  hostCheck() { return { ok: true, detail: 'درخواست سمت سرور است؛ host permission لازم نیست.' }; },
  permissions() { return [{ name: 'manage_options / edit_posts', reason: 'صفحهٔ تنظیمات و اجرای AI' }]; },
};
