// اعتبارسنجی Figma: manifest، UI/main، پیام‌ها، شبکه، remote code و secret.
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../../../config.js';
import { listProjectFiles, readProjectFile } from '../../../scaffold.js';
import { getSubtype } from '../subtypes.js';
import { isRecipe, getProvider, defaultProvider } from '../../../ai/registry.js';

const mk = (id, title, ok, detail, file = '', line = null, status = null) =>
  ({ id, title, status: status || (ok ? 'PASS' : 'FAIL'), detail: String(detail).slice(0, 2500), file, line });

export function validateFigma(slug, subtype) {
  const st = getSubtype(subtype);
  const checks = [];
  const files = listProjectFiles(slug);
  const root = path.join(config.workspaceDir, slug);
  let man;
  try { man = JSON.parse(readProjectFile(slug, 'manifest.json')); }
  catch (e) { return [mk('manifest', 'manifest.json معتبر', false, e.message, 'manifest.json')]; }
  const manOk = !!man.name && !!man.api && !!man.main && Array.isArray(man.editorType) && man.editorType.includes('figma');
  checks.push(mk('manifest', 'manifest.json معتبر', manOk, `api=${man.api} main=${man.main} editorType=${man.editorType}`, 'manifest.json'));

  const codeRel = man.main || 'code.js';
  const codeExists = files.includes(codeRel);
  if (st?.isWidget) {
    checks.push(mk('main', 'entry widget ساخته شده (نیازمند build)', codeExists, codeExists ? 'موجود' : 'code.js ساخته نشده؛ npm run build لازم است', codeRel, null, codeExists ? 'PASS' : 'BLOCKED'));
    checks.push(mk('widget', 'ساختار Widget در manifest', man.widgetApi === '1.0.0' && man.containsWidget === true, `widgetApi=${man.widgetApi} containsWidget=${man.containsWidget}`, 'manifest.json'));
  } else {
    checks.push(mk('main', 'entry اصلی موجود است', codeExists, codeExists ? 'موجود' : 'نیست', codeRel));
    checks.push(mk('widget', 'Widget با Plugin مخلوط نشده', !man.widgetApi && !man.containsWidget, 'manifest Plugin است', 'manifest.json'));
  }
  if (st?.hasUi) checks.push(mk('ui', 'ui.html در manifest و روی دیسک', !!man.ui && files.includes(man.ui), man.ui || 'ui تعریف نشده', 'manifest.json'));

  const code = codeExists ? readProjectFile(slug, codeRel) : '';
  const ui = man.ui && files.includes(man.ui) ? readProjectFile(slug, man.ui) : '';
  if (ui) {
    const codeSends = /figma\.ui\.postMessage/.test(code);
    const codeGuard = /typeof\s+msg\.|msg\.type\s*!==|switch\s*\(/.test(code);
    const uiGuard = !codeSends || /pluginMessage/.test(ui);
    const inputGuard = !/<(textarea|input)/i.test(ui) || /maxlength=/.test(ui);
    checks.push(mk('messages', 'پیام‌های UI و main اعتبارسنجی می‌شوند', codeGuard && uiGuard && inputGuard, `codeGuard=${codeGuard} uiGuard=${uiGuard} inputGuard=${inputGuard}`, codeRel));
  }

  const domains = (man.networkAccess?.allowedDomains || []).filter((d) => d !== 'none');
  let studioManifest = {};
  try { studioManifest = JSON.parse(readProjectFile(slug, 'studio.project.json')); } catch {}
  const aiRecipes = (studioManifest.capabilities || []).filter(isRecipe);
  const aiHost = aiRecipes.length ? (getProvider(studioManifest.aiProvider) || defaultProvider()).host : null;
  const expected = [...(st?.networkDomains || []), ...(aiHost ? [aiHost] : [])];
  const same = domains.length === expected.length && domains.every((d) => expected.includes(d));
  checks.push(mk('network', 'networkAccess حداقلی و مطابق Build Plan', same, `manifest=[${domains.join(', ')}] expected=[${expected.join(', ')}]`, 'manifest.json'));

  const remote = /<script[^>]+src=["']https?:/i.test(ui) || /https?:\/\/cdn\./i.test(ui) || /eval\s*\(|new\s+Function\s*\(/.test(code);
  checks.push(mk('remote', 'بدون eval و اسکریپت خارجی', !remote, remote ? 'کد از راه دور یافت شد' : 'پاک'));
  const secret = /sk-[A-Za-z0-9]{16,}/.test(code) || /sk-[A-Za-z0-9]{16,}/.test(ui);
  checks.push(mk('secret', 'secret در source نیست', !secret, secret ? 'کلید hardcode' : 'پاک'));

  if (subtype === 'figma-ai-assistant') {
    const okAi = /clientStorage/.test(code) && /AbortController|TIMEOUT_MS|timeout/.test(code) && /429/.test(code);
    checks.push(mk('ai-confirm', 'AI: clientStorage + timeout + 429', okAi, okAi ? 'سازگار' : 'کمبود محافظ', codeRel));
    const uiKey = /type="password"/.test(ui) && /save-key/.test(ui);
    checks.push(mk('ai-key-mask', 'کلید در UI ماسک/یک‌باره است', uiKey, uiKey ? 'password input' : 'نمایش ناامن', man.ui));
  }
  return checks;
}
