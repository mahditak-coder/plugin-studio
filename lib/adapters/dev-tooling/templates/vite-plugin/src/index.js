// پلاگین Vite/Rollup: Markdown → ماژول HTML امن.
function mdToHtml() {
  return {
    name: 'plugin-studio-markdown-to-html',
    enforce: 'pre',
    transform(code, id) {
      if (!id.endsWith('.md')) return null;
      const safe = String(code).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
      const html = '<article>' + safe.replace(/^# (.+)$/gm, '<h1>$1</h1>') + '</article>';
      return { code: `export default ${JSON.stringify(html)};`, map: null };
    },
  };
}
module.exports = mdToHtml;
