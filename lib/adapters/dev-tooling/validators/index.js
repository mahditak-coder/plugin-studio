// اعتبارسنجی خانوادهٔ ابزار توسعه: ساختار، YAML، CLI و امنیت.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import YAML from 'yaml';
import { config } from '../../../config.js';
import { listProjectFiles, readProjectFile } from '../../../scaffold.js';

const mk = (id, title, ok, detail, file = '', status = null) => ({ id, title, status: status || (ok ? 'PASS' : 'FAIL'), detail: String(detail).slice(0, 2500), file, line: null });
const rootOf = (slug) => path.join(config.workspaceDir, slug);

export function projectContext(slug) {
  // slug برای بررسی‌های وابسته به خواندن فایل نگه داشته می‌شود.
  const root = rootOf(slug);
  const files = listProjectFiles(slug);
  const pkg = JSON.parse(readProjectFile(slug, 'package.json'));
  const textFiles = files.filter((f) => /\.(js|mjs|cjs|ts|json|yml|yaml|md|sh)$/.test(f)).map((rel) => ({ rel, src: readProjectFile(slug, rel) }));
  return { slug, root, files, pkg, textFiles, all: textFiles.map((t) => t.src).join('\n'), has: (rel) => files.includes(rel) };
}

function run(root, argv, timeout = 30000) {
  const env = { PATH: process.env.PATH, HOME: path.join(root, '.home'), TMPDIR: path.join(root, '.tmp'), LANG: 'C.UTF-8' };
  fs.mkdirSync(env.HOME, { recursive: true });
  fs.mkdirSync(env.TMPDIR, { recursive: true });
  const r = spawnSync(argv[0], argv.slice(1), { cwd: root, env, shell: false, encoding: 'utf8', timeout });
  return { status: r.status, out: `${r.stdout || ''}${r.stderr || ''}`.slice(-2000), error: r.error?.message };
}

export function genericChecks(ctx) {
  const checks = [];
  const required = ['name', 'version', 'description', 'license', 'engines'];
  const missing = required.filter((k) => !ctx.pkg[k]);
  checks.push(mk('package', 'package.json معتبر با فیلدهای اجباری', missing.length === 0 && !!ctx.pkg.engines?.node, missing.join(', ') || `node ${ctx.pkg.engines?.node}`));
  const evalFile = ctx.textFiles.find((t) => /\beval\s*\(|new\s+Function\s*\(/.test(t.src));
  checks.push(mk('no-eval', 'بدون eval و new Function', !evalFile, evalFile?.rel || 'پاک'));
  const post = ctx.pkg.scripts && Object.keys(ctx.pkg.scripts).some((k) => /postinstall|preinstall/.test(k));
  checks.push(mk('no-postinstall', 'بدون postinstall', !post, post ? 'script نصب خودکار دارد' : 'پاک'));
  const secret = ctx.textFiles.find((t) => /sk-[A-Za-z0-9]{16,}|AIza[0-9A-Za-z_-]{20,}/.test(t.src));
  checks.push(mk('secret', 'secret در سورس نیست', !secret, secret?.rel || 'پاک'));
  return checks;
}

export function actionChecks(ctx, subtype) {
  const checks = [];
  let doc = null, err = '';
  try { doc = YAML.parse(fs.readFileSync(path.join(ctx.root, 'action.yml'), 'utf8')); } catch (e) { err = e.message; }
  const using = doc?.runs?.using;
  const allowed = ['node20', 'node24', 'composite'];
  checks.push(mk('action-yml', 'action.yml معتبر و فیلدهای اجباری', !!doc && !!doc.name && !!doc.description && !!doc.runs, err || `using=${using}`, 'action.yml'));
  checks.push(mk('action-runtime', 'runs.using مقدار مجاز است', allowed.includes(using), using || 'ندارد', 'action.yml'));
  if (using && using.startsWith('node')) {
    const main = doc?.runs?.main;
    checks.push(mk('action-main', 'فایل main اعلام‌شده موجود است', !!main && fs.existsSync(path.join(ctx.root, main)), main || 'ندارد', 'action.yml'));
    const inputs = Object.keys(doc?.inputs || {});
    const outputs = Object.keys(doc?.outputs || {});
    const code = ctx.textFiles.filter((t) => /^src\//.test(t.rel)).map((t) => t.src).join('\n');
    const readInputs = [...code.matchAll(/getInput\(\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
    const setOutputs = [...code.matchAll(/setOutput\(\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
    const badIn = readInputs.filter((i) => !inputs.includes(i));
    const badOut = setOutputs.filter((o) => !outputs.includes(o));
    checks.push(mk('action-io', 'ورودی/خروجی‌های کد با action.yml هم‌خوان‌اند', badIn.length === 0 && badOut.length === 0, `inputs=[${inputs}] read=[${readInputs}] outputs=[${outputs}] set=[${setOutputs}]`, 'action.yml'));
  }
  return checks;
}

export function workflowChecks(ctx) {
  const rel = ctx.files.find((f) => /^\.github\/workflows\/.*\.ya?ml$/.test(f));
  if (!rel) return [mk('workflow-yml', 'workflow موجود است', false, 'فایل workflow یافت نشد')];
  let doc = null, err = '';
  try { doc = YAML.parse(readProjectFile(ctx.slug, rel)); } catch (e) { err = e.message; }
  const jobs = doc?.jobs || {};
  const hasMatrix = Object.values(jobs).some((j) => j?.strategy?.matrix);
  const hasPerm = !!doc?.permissions;
  return [mk('workflow-yml', 'workflow YAML معتبر با matrix و permissions', !!doc && hasMatrix && hasPerm, err || `matrix=${hasMatrix} permissions=${hasPerm}`, rel)];
}

export function eslintChecks(ctx) {
  const checks = [];
  const rule = ctx.textFiles.find((t) => /rules\//.test(t.rel) && /create\s*\(/.test(t.src));
  checks.push(mk('eslint-structure', 'ساختار پلاگین flat config', !!rule && ctx.has('eslint.config.js') && /module\.exports\s*=/.test(ctx.all), rule?.rel || 'rule یافت نشد'));
  const meta = rule ? /meta\s*:/.test(rule.src) && /docs\s*:/.test(rule.src) && /type\s*:/.test(rule.src) && /messages\s*:/.test(rule.src) : false;
  checks.push(mk('eslint-rule-meta', 'rule دارای meta.docs/type/messages', meta, meta ? 'کامل' : 'ناقص', rule?.rel || ''));
  const tester = ctx.textFiles.find((t) => /^tests\//.test(t.rel) && /RuleTester/.test(t.src));
  checks.push(mk('eslint-tester', 'RuleTester با valid و invalid', !!tester && /valid\s*:/.test(tester.src) && /invalid\s*:/.test(tester.src), tester?.rel || 'یافت نشد'));
  const fixer = rule ? /fixable/.test(rule.src) && /fix\s*:/.test(rule.src) : false;
  checks.push(mk('eslint-fixer', 'fixer اعلام و پیاده شده است', fixer, fixer ? 'fixable + fix' : 'بدون fixer'));
  const eslintInstalled = fs.existsSync(path.join(ctx.root, 'node_modules', 'eslint'));
  checks.push(mk('eslint-test', 'اجرای RuleTester', eslintInstalled, eslintInstalled ? 'آماده اجرا' : 'eslint در پروژه نصب نیست؛ npm install لازم است', '', eslintInstalled ? 'NOT_RUN' : 'BLOCKED'));
  return checks;
}

export function npmChecks(ctx) {
  const checks = [];
  const exp = ctx.pkg.exports || {};
  const hasDual = exp['.'] && exp['.'].import && exp['.'].require;
  checks.push(mk('npm-exports', 'exports map دوگانه (import/require)', !!hasDual, JSON.stringify(exp['.'] || null)));
  checks.push(mk('npm-types', 'فیلد types موجود است', !!ctx.pkg.types || !!exp['.']?.types, ctx.pkg.types || exp['.'].types || 'ندارد'));
  checks.push(mk('npm-sideeffects', 'sideEffects: false', ctx.pkg.sideEffects === false, String(ctx.pkg.sideEffects)));
  return checks;
}

export function cliChecks(ctx, subtype) {
  const checks = [];
  const entry = subtype === 'gh-cli-extension' ? `gh-${ctx.slug}` : 'bin/cli.js';
  if (!ctx.has(entry)) return [mk('cli-entry', 'فایل اجرایی موجود است', false, entry)];
  const argv = subtype === 'gh-cli-extension' ? ['bash', entry, '--help'] : ['node', entry, '--help'];
  const help = run(ctx.root, argv);
  checks.push(mk('cli-help', '--help با کد خروج ۰', help.status === 0 && !!help.out.trim(), help.error || help.out.slice(0, 300)));
  const vArg = subtype === 'gh-cli-extension' ? ['bash', entry, '--version'] : ['node', entry, '--version'];
  const ver = run(ctx.root, vArg);
  checks.push(mk('cli-version', '--version با کد خروج ۰', ver.status === 0, ver.error || ver.out.trim().slice(0, 200)));
  if (subtype !== 'gh-cli-extension') {
    const bad = run(ctx.root, ['node', entry, '--bad-option']);
    checks.push(mk('cli-invalid', 'آرگومان نامعتبر کد غیرصفر و پیام روشن', bad.status !== 0 && !!bad.out.trim(), `status=${bad.status} ${bad.out.trim().slice(0, 160)}`));
  }
  if (subtype === 'gh-cli-extension') {
    const pkgName = String(ctx.pkg.name || '');
    checks.push(mk('gh-extension-name', 'نام اجرایی با نام مخزن gh- هم‌خوان است', pkgName === `gh-${ctx.slug}` && ctx.has(`gh-${ctx.slug}`), `package=${pkgName} file=gh-${ctx.slug}`));
  }
  return checks;
}
