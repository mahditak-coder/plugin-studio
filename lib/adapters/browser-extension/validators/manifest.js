// اعتبارسنجی manifest، permissionها، کد از راه دور، کلید API و metadata یوزراسکریپت.
import fs from 'node:fs';
import path from 'node:path';

export const API_PERMISSION = {
  storage: 'storage', tabs: 'tabs', contextMenus: 'contextMenus', scripting: 'scripting',
  notifications: 'notifications', commands: 'commands', omnibox: 'omnibox', sidePanel: 'sidePanel',
  declarativeNetRequest: 'declarativeNetRequest', offscreen: 'offscreen', action: null,
  runtime: null, i18n: null, devtools: null, windows: null, alarms: null,
};

export function validateManifestObject(m) {
  const errors = [];
  if (!m || typeof m !== 'object') return ['manifest شیء معتبر نیست'];
  if (m.manifest_version !== 3) errors.push('manifest_version باید 3 باشد');
  for (const k of ['name', 'version', 'description']) if (!m[k]) errors.push(`فیلد ${k} موجود نیست`);
  for (const s of ['16', '48', '128']) if (!m.icons?.[s]) errors.push(`آیکون ${s} در manifest نیست`);
  if (m.permissions && !Array.isArray(m.permissions)) errors.push('permissions باید آرایه باشد');
  if (m.host_permissions && !Array.isArray(m.host_permissions)) errors.push('host_permissions باید آرایه باشد');
  return errors;
}

export function referencedFiles(m) {
  const list = [];
  if (m.background?.service_worker) list.push(m.background.service_worker);
  for (const s of m.background?.scripts || []) list.push(s);
  if (m.action?.default_popup) list.push(m.action.default_popup);
  if (m.options_ui?.page) list.push(m.options_ui.page);
  if (m.side_panel?.default_path) list.push(m.side_panel.default_path);
  if (m.devtools_page) list.push(m.devtools_page);
  for (const cs of m.content_scripts || []) list.push(...(cs.js || []), ...(cs.css || []));
  for (const v of Object.values(m.icons || {})) list.push(v);
  for (const v of Object.values(m.action?.default_icon || {})) list.push(v);
  return [...new Set(list.filter((x) => typeof x === 'string'))];
}

export function usedApis(sources) {
  const used = new Set();
  const re = /\b(?:chrome|browser|ext|extApi)\.([A-Za-z][A-Za-z0-9]*)/g;
  for (const src of sources) {
    let m;
    while ((m = re.exec(src)) !== null) {
      const perm = API_PERMISSION[m[1]];
      if (perm) used.add(perm);
    }
  }
  return used;
}

// permission اعلام‌شده باید استفاده شود و API استفاده‌شده باید permission داشته باشد.
export function checkPermissions(m, sources) {
  const errors = [];
  const declared = new Set(m.permissions || []);
  const used = usedApis(sources);
  for (const perm of used) {
    const satisfied = declared.has(perm) || (perm === 'tabs' && declared.has('activeTab'));
    if (!satisfied) errors.push(`API برای «${perm}» استفاده شده ولی permission اعلام نشده است`);
  }
  for (const perm of declared) {
    if (perm === 'activeTab') {
      if (!used.has('tabs')) errors.push('permission «activeTab» استفاده نشده است');
      continue;
    }
    if (!used.has(perm)) errors.push(`permission «${perm}» اعلام شده ولی در کد استفاده نشده است`);
  }
  return errors;
}

export function checkAllUrls(m, reason = '') {
  const all = [...(m.host_permissions || []), ...((m.content_scripts || []).flatMap((c) => c.matches || []))];
  return all.includes('<all_urls>') && !String(reason).trim() ? ['<all_urls> بدون توضیح در Build Plan استفاده شده است'] : [];
}

export function checkRemoteCode(files) {
  const errors = [];
  for (const { rel, src } of files) {
    if (!/\.(js|html|htm)$/i.test(rel)) continue;
    if (/\beval\s*\(/.test(src)) errors.push(`${rel}: eval استفاده شده`);
    if (/new\s+Function\s*\(/.test(src)) errors.push(`${rel}: new Function استفاده شده`);
    if (/(?:src|href)\s*=\s*["']https?:\/\//i.test(src) && /<script|<link/i.test(src)) errors.push(`${rel}: اسکریپت/استایل خارجی`);
    if (/https?:\/\/cdn\./i.test(src)) errors.push(`${rel}: CDN خارجی`);
  }
  return errors;
}

export function checkApiKey(files) {
  const errors = [];
  for (const { rel, src } of files) {
    if (/sk-[A-Za-z0-9]{16,}/.test(src)) errors.push(`${rel}: کلید شبیه API hardcode شده است`);
    if (/(?:apiKey|api_key|token)\s*[:=]\s*['"][^'"]{12,}['"]/.test(src)) errors.push(`${rel}: مقدار محرمانه hardcode شده است`);
  }
  return errors;
}

export function checkAiKeyIsolation(files, hasAiSubtype) {
  if (!hasAiSubtype) return [];
  const content = files.filter((f) => /content[^/]*\.js$/.test(f.rel));
  const errors = [];
  for (const f of content) {
    if (/storage|apiKey|api_key|Authorization|Bearer/.test(f.src)) errors.push(`${f.rel}: content script به کلید/storage دسترسی دارد`);
  }
  return errors;
}

export function parseUserscriptMetadata(src) {
  const block = String(src || '').match(/\/\/\s*==UserScript==([\s\S]*?)\/\/\s*==\/UserScript==/);
  if (!block) return { ok: false, error: 'metadata block یافت نشد', fields: {}, missing: ['block'] };
  const fields = {};
  for (const line of block[1].split(/\r?\n/)) {
    const m = line.match(/^\s*\/\/\s*@(\S+)\s+(.*)$/);
    if (m) (fields[m[1]] ||= []).push(m[2].trim());
  }
  const missing = ['name', 'namespace', 'version', 'match', 'grant', 'run-at'].filter((k) => !fields[k]?.length);
  return { ok: missing.length === 0, fields, missing, error: missing.length ? `فیلدهای ناقص: ${missing.join(', ')}` : '' };
}

export function readTextFiles(root, rels) {
  return rels.filter((r) => /\.(js|html|htm|json|css)$/i.test(r)).map((rel) => {
    try { return { rel, src: fs.readFileSync(path.join(root, rel), 'utf8') }; } catch { return null; }
  }).filter(Boolean);
}
