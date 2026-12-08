// پلاگین Prettier برای زبان نمونه.
const languages = [{ name: 'PSLang', parsers: ['pslang'], extensions: ['.pslang'], vscodeLanguageIds: ['pslang'] }];
const parsers = {
  pslang: {
    parse: (text) => ({ type: 'root', value: String(text) }),
    astFormat: 'pslang-ast',
    locStart: () => 0,
    locEnd: (node) => String(node.value).length,
  },
};
const printers = { 'pslang-ast': { print: (path) => String(path.node.value) } };
module.exports = { languages, parsers, printers };
