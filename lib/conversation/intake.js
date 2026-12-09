// تحلیل ایده: تشخیص از رجیستری + تحلیل اختیاری موتور آزمایشی/واقعی با JSON معتبر.
import { planPreview, detectRecipes } from './engine-bridge.js';

const SCHEMA_KEYS = ['summary', 'missing', 'questions', 'suggestions', 'assumptions', 'readyToPlan'];

export function validateAnalysis(obj) {
  if (!obj || typeof obj !== 'object') return false;
  if (typeof obj.summary !== 'string' || obj.summary.length < 8) return false;
  if (!Array.isArray(obj.missing) || !Array.isArray(obj.questions) || !Array.isArray(obj.suggestions) || !Array.isArray(obj.assumptions)) return false;
  if (typeof obj.readyToPlan !== 'boolean') return false;
  if (obj.questions.length > 4 || obj.suggestions.length > 2) return false;
  for (const q of obj.questions) {
    if (!q || typeof q.id !== 'string' || typeof q.text !== 'string' || !Array.isArray(q.options) || q.options.length < 2) return false;
  }
  return true;
}

export async function analyze(idea, { engine, providerId } = {}) {
  const detected = planPreview(String(idea || ''));
  const recipes = detectRecipes(String(idea || ''));
  let analysis = null;
  let lastError = null;
  if (engine && typeof engine.analyze === 'function') {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const raw = await engine.analyze({ idea, detected, providerId });
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (parsed?.invalidRaw) throw new Error('تحلیل نامعتبر');
        if (validateAnalysis(parsed)) { analysis = parsed; break; }
        lastError = new Error('پاسخ مدل ساختار معتبری نداشت');
      } catch (e) { lastError = e; }
    }
    // مدل واقعی در دسترس بود ولی شکست خورد؛ هیچ تحلیل جایگزینی نمایش داده نمیشود.
    if (!analysis) throw lastError || new Error('تحلیل توسط مدل انجام نشد');
    return { detected, recipes, analysis, smartUsed: true };
  }
  // بدون موتور (حالت قدیمی) صرفاً تشخیص رجیستری، بدون ادعای تحلیل هوشمند.
  analysis = {
    summary: `برداشت استودیو: ${String(idea || '').slice(0, 120)}.`,
    missing: [], questions: [], suggestions: [], assumptions: [], readyToPlan: !!detected?.subtypeId,
  };
  return { detected, recipes, analysis, smartUsed: false };
}
