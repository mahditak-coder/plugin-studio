// هایلایت سبک و ایمن: ابتدا tokenize روی متن خام، سپس escape هر تکه.
import { esc } from './core.js';

const PHP = /\b(?:if|else|elseif|endif|for|foreach|while|switch|case|break|continue|return|function|class|final|public|private|protected|static|new|array|echo|require_once|require|include|isset|empty|null|true|false|global|define|add_action|add_shortcode|esc_html|esc_attr|sanitize_text_field|wp_verify_nonce|current_user_can)\b|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|\/\*[\s\S]*?\*\/|\/\/[^\n]*|#[^\n]*|\b\d+\b/g;
const JS = /\b(?:const|let|var|function|return|if|else|for|while|await|async|import|from|export|new|class|try|catch|throw|null|true|false)\b|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`|\/\*[\s\S]*?\*\/|\/\/[^\n]*|\b\d+\b/g;
const CSS = /[.#][\w-]+|@[\w-]+|\b(?:color|background|border|margin|padding|display|font|width|height|position|flex|grid)\b|\b\d+(?:px|rem|vh|vw|%)?\b|\/\*[\s\S]*?\*\//g;

export function highlight(code, ext = '') {
  const re = ext === 'php' ? PHP : ext === 'css' ? CSS : JS;
  re.lastIndex = 0;
  let out = '', last = 0, m;
  while ((m = re.exec(code)) !== null) {
    out += esc(code.slice(last, m.index));
    const raw = m[0];
    let cls = 'tok-key';
    if (/^['"`]/.test(raw)) cls = 'tok-str';
    else if (/^(\/\/|\/\*|#)/.test(raw)) cls = 'tok-com';
    else if (/^\d/.test(raw)) cls = 'tok-num';
    out += `<span class="${cls}">${esc(raw)}</span>`;
    last = m.index + raw.length;
    if (raw.length === 0) re.lastIndex++;
  }
  return out + esc(code.slice(last));
}
