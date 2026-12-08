// رجیستری AI: providerها، recipeها، bindingها و اتصال به پروژه. بدون وابستگی به Adapter خاص.
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';
import { listProjectFiles, readProjectFile, renderTokens } from '../scaffold.js';
import { safeJoin, readJson } from '../util.js';
import providersData from './providers.json' with { type: 'json' };
import { RECIPES } from './recipes/index.js';
import { BINDINGS } from './bindings/index.js';
import { validateAiProject } from './validators/index.js';

const PROVIDERS = providersData.providers || [];
export const isRecipe = (id) => RECIPES.some((r) => r.id === id);
export const recipeIds = () => RECIPES.map((r) => r.id);
export function providers() { return PROVIDERS.map((p) => ({ ...p })); }
export function getProvider(id) { return PROVIDERS.find((p) => p.id === id) || null; }
export function defaultProvider() { return PROVIDERS[0]; }
export function recipes() { return RECIPES.map((r) => ({ ...r })); }
export function getRecipe(id) { return RECIPES.find((r) => r.id === id) || null; }
export function bindingFor(platform) { return BINDINGS[platform] || null; }

// نگاشت عمومی target/subtype به binding؛ هسته از این جزئیات بی‌خبر است.
export function platformForProject(m) {
  if (!m) return null;
  if (m.target === 'wordpress-basic' || m.target === 'woocommerce-extension') return 'wordpress';
  if (m.target === 'browser-extension') return m.subtype === 'userscript-basic' ? 'userscript' : 'browser-extension';
  if (m.target === 'vscode-extension') return 'vscode';
  if (m.target === 'obsidian-plugin') return 'obsidian';
  if (m.target === 'figma-plugin') return 'figma';
  if (m.target === 'dev-tooling') return 'dev-tooling';
  return null;
}
export function listBindings() { return Object.keys(BINDINGS); }

// دو مرحله‌ای: پلتفرم/ساب‌تایپ قبلاً مشخص شده؛ این‌جا فقط recipeهای AI از متن.
const DETECT = [
  ['ai-summarize', ['خلاصه', 'چکیده', 'summary']],
  ['ai-translate', ['ترجمه', 'translate', 'به فارسی']],
  ['ai-rewrite', ['بازنویسی', 'لحن', 'کوتاه‌تر', 'rewrite']],
  ['ai-generate', ['تولید', 'بنویسد', 'پیشنهاد متن', 'پیشنهاد بده', 'راه‌حل', 'توضیح محصول', 'عنوان سئو']],
  ['ai-chat', ['چت', 'گفت‌وگو', 'بپرسم', 'chat']],
  ['ai-classify', ['دسته‌بندی', 'برچسب', 'تشخیص', 'مشکوک', 'اسپم', 'علامت بزند']],
  ['ai-extract', ['استخراج', 'جدول کند', 'JSON']],
  ['ai-vision', ['تصویر', 'عکس', 'اسکرین‌شات', 'vision']],
  ['ai-knowledge-base', ['از روی اسناد', 'پایگاه دانش', 'سؤال از فایل‌ها', 'کل vault']],
  ['ai-actions', ['خودش انجام بدهد', 'اعمال کند', 'عمل کند', 'نام‌گذاری کند']],
];
export function detectRecipes(idea) {
  const text = String(idea || '').toLowerCase();
  const hits = [];
  for (const [id, keys] of DETECT) {
    const matched = keys.filter((k) => text.includes(String(k).toLowerCase()));
    if (matched.length) hits.push({ id, matched, score: matched.length });
  }
  return hits.sort((a, b) => b.score - a.score);
}

function context({ slug, platform, recipes: recipeList, providerId, subtype }) {
  const project = readJson(path.join(config.workspaceDir, slug, 'project.json'), {}) || {};
  const tokens = renderTokens(slug, project.name || slug);
  const provider = getProvider(providerId) || defaultProvider();
  const dir = path.join(config.workspaceDir, slug);
  const chosen = (recipeList || []).filter(isRecipe).map(getRecipe);
  return {
    slug, name: project.name || slug, platform, subtype: subtype || null, recipes: chosen, recipeIds: chosen.map((r) => r.id),
    provider, tokens, dir, files: listProjectFiles(slug),
    read: (rel) => readProjectFile(slug, rel),
    has: (rel) => fs.existsSync(path.join(dir, rel)),
  };
}

function render(text, tokens) {
  let out = String(text || '');
  for (const [k, v] of Object.entries(tokens)) out = out.split(k).join(v);
  return out.replace(/\{\{PROVIDER_HOST\}\}/g, '');
}

// اعمال binding AI روی پروژهٔ ساخته‌شده و برگرداندن جزئیات واقعی.
export async function applyToProject({ slug, platform, subtype, recipes: recipeList = [], providerId } = {}) {
  const binding = BINDINGS[platform];
  if (!binding) return { ok: false, status: 'BLOCKED', message: `binding AI برای ${platform} وجود ندارد`, details: [], artifacts: [], errors: [platform] };
  const ctx = context({ slug, platform, subtype, recipes: recipeList, providerId });
  if (!ctx.recipes.length) return { ok: true, status: 'NOT_RUN', message: 'recipe AI انتخاب نشده است', details: [], artifacts: [], errors: [] };
  const written = [];
  try {
    for (const f of binding.files(ctx) || []) {
      const full = safeJoin(ctx.dir, f.rel);
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, render(f.content, ctx.tokens), { mode: 0o644 });
      written.push(f.rel);
    }
    for (const inj of binding.inject(ctx) || []) {
      const full = safeJoin(ctx.dir, inj.rel);
      if (!fs.existsSync(full)) continue;
      let src = fs.readFileSync(full, 'utf8');
      if (inj.mode === 'replace') {
        if (!src.includes(inj.find)) continue;
        src = src.replace(inj.find, render(inj.content, ctx.tokens));
      } else if (inj.mode === 'prepend') {
        src = render(inj.content, ctx.tokens) + '\n' + src;
      } else {
        src = src + '\n' + render(inj.content, ctx.tokens);
      }
      fs.writeFileSync(full, src);
      written.push(inj.rel);
    }
    for (const rel of binding.manifestFiles(ctx) || []) {
      const full = safeJoin(ctx.dir, rel);
      if (!fs.existsSync(full)) continue;
      const before = fs.readFileSync(full, 'utf8');
      if (binding.manifestPatchText) {
        const patched = binding.manifestPatchText(ctx, before, rel);
        if (patched) { fs.writeFileSync(full, patched); written.push(rel); }
      } else {
        const patched = binding.manifestPatch(ctx, JSON.parse(before), rel);
        if (patched) { fs.writeFileSync(full, JSON.stringify(patched, null, 2) + '\n'); written.push(rel); }
      }
    }
    for (const rel of binding.readmeFiles(ctx) || []) {
      const full = safeJoin(ctx.dir, rel);
      if (!fs.existsSync(full)) continue;
      const note = binding.readme(ctx);
      if (note && !fs.readFileSync(full, 'utf8').includes('حریم خصوصی هوش مصنوعی')) fs.appendFileSync(full, `\n${note}\n`);
      written.push(rel);
    }
    return { ok: true, status: 'PASS', message: `${written.length} فایل AI اعمال شد`, details: [...new Set(written)], artifacts: [...new Set(written)], errors: [] };
  } catch (e) {
    return { ok: false, status: 'FAIL', message: e.message, details: written, artifacts: written, errors: [e.message] };
  }
}

export function validateProject({ slug, platform, subtype, recipes: recipeList = [] } = {}) {
  const binding = BINDINGS[platform];
  if (!binding) return [{ id: 'ai-binding', title: 'binding AI', status: 'BLOCKED', detail: platform, file: '', line: null }];
  const ctx = context({ slug, platform, subtype, recipes: recipeList });
  if (!ctx.recipes.length) return [];
  return validateAiProject(ctx, binding);
}

export function buildPlanSection({ platform, recipes: recipeList = [], providerId, language = 'fa' } = {}) {
  const binding = BINDINGS[platform];
  const chosen = (recipeList || []).filter(isRecipe).map(getRecipe);
  if (!chosen.length) return null;
  const provider = getProvider(providerId) || defaultProvider();
  const needs = { vision: chosen.some((r) => r.requires?.vision), embeddings: chosen.some((r) => r.requires?.embeddingsOptional), toolCalling: chosen.some((r) => r.requires?.toolCalling) };
  return {
    recipes: chosen.map((r) => ({ id: r.id, name: r.name, requires: r.requires, maxInput: r.maxInput, dataSent: r.dataSent })),
    provider: { id: provider.id, name: provider.name, baseUrl: provider.baseUrl, defaultModel: provider.defaultModels?.[0] || '', changeableByAdmin: true, hardcoded: false },
    providerSupport: { streaming: !!provider.streaming, vision: !!provider.vision, toolCalling: !!provider.toolCalling, embeddings: !!provider.embeddings },
    requirements: needs,
    providerWarnings: needs.vision && !provider.vision ? ['provider انتخاب‌شده vision ندارد؛ ai-vision اجرا نخواهد شد.'] : [],
    keyStorage: binding.keyStore,
    dataSent: [...new Set(chosen.map((r) => r.dataSent))],
    domains: provider.host ? [provider.host] : [],
    permissions: binding.permissions ? binding.permissions({ provider }) : [],
    noKeyBehavior: 'افزونه بدون خطای مرگبار بالا می‌آید و پیام «کلید API وارد نشده است» نشان می‌دهد؛ هیچ پاسخ نمایشی پیش‌فرض نیست.',
    demoModeDefault: false,
    costEstimate: 'تخمین: هر خلاصه‌سازی حدود یک درخواست با ۱ تا ۳ هزار توکن است؛ هزینه به provider و مدل بستگی دارد.',
    privacyNotice: 'فقط متن/دادهٔ لازم و پس از اقدام روشن کاربر به provider ارسال می‌شود؛ کلید در لاگ نوشته نمی‌شود.',
    acceptanceCriteria: ['بدون کلید crash نمی‌کند', 'timeout و 401/429/5xx مدیریت می‌شود', 'provider و model از تنظیمات خوانده می‌شوند', 'بدون ارسال خودکار داده', 'ai-actions فقط با تأیید'],
    language,
  };
}
