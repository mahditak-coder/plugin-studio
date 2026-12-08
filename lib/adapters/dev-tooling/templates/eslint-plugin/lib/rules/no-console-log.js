// rule: console.log در فایل‌های غیر تست ممنوع، با fixer حذف.
module.exports = {
  meta: {
    type: 'suggestion',
    docs: { description: 'console.log را در فایل‌های غیر تست ممنوع می‌کند.', recommended: true },
    messages: { unexpected: 'console.log در کد غیر تست مجاز نیست.' },
    fixable: 'code',
    schema: [],
  },
  create(context) {
    const filename = String(context.filename || (context.getFilename ? context.getFilename() : ''));
    if (/(^|\/)(tests?|__tests__)\//.test(filename) || /\.(test|spec)\.[cm]?js$/.test(filename)) return {};
    return {
      CallExpression(node) {
        const callee = node.callee;
        if (callee?.type === 'MemberExpression' && callee.object?.name === 'console' && callee.property?.name === 'log') {
          context.report({ node, messageId: 'unexpected', fix: (fixer) => fixer.remove(node) });
        }
      },
    };
  },
};
