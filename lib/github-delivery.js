// انتشار خودکار اختیاری: مخزن + push + tag + Release + asset، با HTTP قابل تزریق در تست.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { config } from './config.js';

export function resolveGithubToken() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN;
  if (process.env.GH_TOKEN) return process.env.GH_TOKEN;
  const r = spawnSync('gh', ['auth', 'token'], { shell: false, encoding: 'utf8', timeout: 15000 });
  return r.status === 0 ? String(r.stdout || '').trim() : '';
}

const BAD_FILE = /(^|\/)(node_modules|\.git|\.env)(\/|$)|(^|\/)(chat|tests|jobs|activity|conversation)\.json$|(^|\/)(\.env|.*\.log)$/i;
const SECRET = /sk-[A-Za-z0-9]{16,}|AIza[0-9A-Za-z_-]{20,}|ghp_[A-Za-z0-9]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|Bearer\s+[A-Za-z0-9._-]{20,}/;

export function projectFiles(slug) {
  const root = path.join(config.workspaceDir, slug);
  const out = [];
  const walk = (dir, rel = '') => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const r = rel ? rel + '/' + e.name : e.name;
      if (BAD_FILE.test(r)) continue;
      if (e.isDirectory()) walk(path.join(dir, e.name), r);
      else if (e.isFile()) out.push(r);
    }
  };
  walk(root);
  return out;
}

export function scanSecrets(slug) {
  const root = path.join(config.workspaceDir, slug);
  const hits = [];
  for (const rel of projectFiles(slug)) {
    if (!/\.(js|ts|json|md|txt|yml|yaml|php|html|css|env|example)$/i.test(rel)) continue;
    try {
      const src = fs.readFileSync(path.join(root, rel), 'utf8');
      if (SECRET.test(src)) hits.push(rel);
    } catch {}
  }
  return { ok: hits.length === 0, hits };
}

export function brief(slug, conversation) {
  const c = conversation || {};
  if (!c.idea) return '';
  const lines = [
    `# خلاصهٔ پروژه`,
    '',
    `## درخواست نهایی`, c.idea,
    `## پاسخهای.carبر`, ...Object.entries(c.answers || {}).map(([k, v]) => `- ${k}: ${v}`),
    `## پیشنهادهای پذیرفتهشده`, ...(c.acceptedSuggestions || []).map((s) => `- ${s.text || s.id}`),
    `## فرضها`, ...(c.assumptions || []).map((a) => `- ${a}`),
    `## محدودیتها`, ...(c.card?.notDone || []).map((a) => `- ${a}`),
    `## نسخه`, c.version || '1.0.0',
    '',
  ];
  return lines.filter((x) => x !== undefined).join('\n').replace(/\{[^{}]+\}/g, '').replace(/[\uFFFD]/g, '') + '\n';
}

function headers(token) { return { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json', 'X-GitHub-Api-Version': '2022-11-28' }; }

async function api(fetchImpl, token, method, urlPath, body) {
  const r = await fetchImpl('https://api.github.com' + urlPath, { method, headers: headers(token), body: body ? JSON.stringify(body) : undefined });
  const text = await r.text();
  let data; try { data = JSON.parse(text); } catch { data = text; }
  return { status: r.status, ok: r.ok, data, message: data?.message || '' };
}

const defaultRunGit = (cwd, args) => spawnSync('git', args, { cwd, shell: false, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } });

export async function publish({ slug, repoName, visibility = 'private', version = '1.0.0', conversation, zipPath, fetchImpl = globalThis.fetch, token = resolveGithubToken(), existingRepo = null, runGit = defaultRunGit } = {}) {
  const result = { ok: false, status: 'FAIL', repo: null, pushed: false, tag: false, release: false, asset: false, message: '', details: [] };
  if (!token) { result.status = 'BLOCKED'; result.message = 'اتصال GitHub تنظیم نشده است. توکن را در .env استودیو بگذارید.'; return result; }
  if (!/^[a-zA-Z0-9._-]{1,100}$/.test(String(repoName || ''))) { result.message = 'نام مخزن نامعتبر است.'; return result; }
  const scan = scanSecrets(slug);
  if (!scan.ok) { result.status = 'BLOCKED'; result.message = 'کلید یا داده حساس در فایلها پیدا شد؛ ارسال متوقف شد.'; result.details = scan.hits; return result; }
  try {
    const root = path.join(config.workspaceDir, slug);
    const briefFile = path.join(root, 'PROJECT-BRIEF.md');
    fs.writeFileSync(briefFile, brief(slug, conversation));
    const made = !existingRepo;
    let created;
    if (made) {
      created = await api(fetchImpl, token, 'POST', '/user/repos', { name: repoName, private: visibility !== 'public', description: `Plugin Studio: ${slug}` });
    } else {
      // برای انتشار مجدد، مالک و آدرس واقعی مخزن از GitHub خوانده می‌شود (نه مقدار فرضی).
      const me = await api(fetchImpl, token, 'GET', '/user');
      const owner = me.ok && me.data?.login ? me.data.login : (process.env.GITHUB_REPO_OWNER || 'owner');
      created = await api(fetchImpl, token, 'GET', `/repos/${owner}/${repoName}`);
      if (created.ok) created.data = { ...created.data, owner: created.data.owner || { login: owner }, clone_url: created.data.clone_url || `https://github.com/${owner}/${repoName}.git`, html_url: created.data.html_url || `https://github.com/${owner}/${repoName}` };
    }
    if (made && created.status === 422) {
      // ممکن است مخزن از تلاش قبلی موجود باشد؛ اگر مالک تأیید شود به همان ادامه می‌دهیم.
      const me = await api(fetchImpl, token, 'GET', '/user');
      const owner = me.ok ? me.data?.login : '';
      const got = owner ? await api(fetchImpl, token, 'GET', `/repos/${owner}/${repoName}`) : { ok: false };
      if (got.ok && got.data?.clone_url) created.ok = true, created.data = got.data;
      else { result.status = 'BLOCKED'; result.message = 'نام مخزن تکراری است یا قابل استفاده نیست؛ نام دیگری بدهید.'; return result; }
    }
    if (!created.ok) { result.status = 'BLOCKED'; result.message = `GitHub در دسترس نیست: ${created.message || created.status}`; return result; }
    result.repo = created.data?.html_url || repoName;

    const init = runGit(root, ['init', '-q']);
    // بدون .git محلی، فرمان‌های git روی مخزن والد اجرا می‌شوند؛ این هرگز مجاز نیست.
    if (init.status || (runGit === defaultRunGit && !fs.existsSync(path.join(root, '.git')))) { result.message = 'ذخیرهٔ محلی ناموفق بود.'; return result; }
    const add = runGit(root, ['add', '-A']);
    const commit = runGit(root, ['-c', 'user.name=Plugin Studio', '-c', 'user.email=studio@local', 'commit', '-q', '-m', 'تحویل محصول توسط Plugin Studio']);
    const hasHead = runGit(root, ['rev-parse', '--verify', 'HEAD']).status === 0;
    if (add.status || (commit.status && !hasHead)) { result.message = 'ذخیرهٔ محلی ناموفق بود.'; return result; }
    runGit(root, ['remote', 'remove', 'origin']);
    const addRemote = runGit(root, ['remote', 'add', 'origin', created.data.clone_url || `https://github.com/${created.data.owner?.login || 'user'}/${repoName}.git`]);
    if (addRemote.status) { result.message = 'تنظیم مخزن ناموفق بود.'; return result; }
    runGit(root, ['branch', '-M', 'main']);
    // توکن فقط از طریق متغیر محیطی به credential helper می‌رسد؛ در آرگومان یا URL نوشته نمی‌شود.
    const helper = ['-c', 'credential.helper=!f() { echo username=x-access-token; echo "password=$PS_GIT_TOKEN"; }; f'];
    process.env.PS_GIT_TOKEN = token;
    let push;
    try { push = runGit(root, [...helper, 'push', '-u', 'origin', 'main']); }
    finally { delete process.env.PS_GIT_TOKEN; }
    result.pushed = push.status === 0;
    if (!result.pushed) { result.status = 'BLOCKED'; result.message = 'ارسال سورس ناموفق بود؛ اتصال یا توکن GitHub را بررسی کنید.'; result.details.push((push.stderr || '').toString().slice(-400)); return result; }

    const tag = `v${version}`;
    const tg = runGit(root, ['tag', '-f', tag]);
    process.env.PS_GIT_TOKEN = token;
    let pt;
    try { pt = runGit(root, [...helper, 'push', 'origin', tag]); }
    finally { delete process.env.PS_GIT_TOKEN; }
    // اگر tag از قبل روی ریموت باشد، push دوباره رد می‌شود؛ این خطا نیست.
    const remoteTag = runGit(root, ['ls-remote', '--tags', 'origin', tag]);
    result.tag = tg.status === 0 && (pt.status === 0 || String(remoteTag.stdout || '').includes(tag));

    const owner = created.data.owner?.login || '';
    let rel = await api(fetchImpl, token, 'POST', `/repos/${owner}/${repoName}/releases`, { tag_name: tag, name: `${repoName} ${version}`, body: 'تولیدشده توسط Plugin Studio', draft: false, prerelease: false });
    // Release برای همان tag شاید از قبل ساخته شده باشد؛ همان را می‌گیریم.
    if (!rel.ok && rel.status === 422) rel = await api(fetchImpl, token, 'GET', `/repos/${owner}/${repoName}/releases/tags/${tag}`);
    result.release = rel.ok;
    if (rel.ok && zipPath && fs.existsSync(zipPath)) {
      const buf = fs.readFileSync(zipPath);
      const assetName = path.basename(zipPath);
      // upload_url الگوی {?name,label} دارد و باید پیش از افزودن query حذف شود.
      const uploadBase = String(rel.data.upload_url || '').replace(/\{.*\}$/, '');
      const r = await fetchImpl(`${uploadBase}?name=${encodeURIComponent(assetName)}`, { method: 'POST', headers: { ...headers(token), 'Content-Type': 'application/zip', 'Content-Length': String(buf.length) }, body: buf });
      result.asset = r.ok;
      if (!r.ok) result.details.push(`Release asset ناموفق: ${r.status}`);
    }
    result.ok = true; result.status = 'PASS'; result.message = result.asset ? 'مخزن، tag و فایل نصب ذخیره شد.' : 'مخزن و tag ذخیره شدند؛ بارگذاری فایل نصب ناموفق بود.';
    return result;
  } catch (e) { result.status = 'BLOCKED'; result.message = e.message; return result; }
}
