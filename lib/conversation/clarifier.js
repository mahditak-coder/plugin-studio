// ساخت سؤالهای رفتاری، پیشنهادها و فرضها. سؤال فنی ممنوع است.
import { platformQuestions, suggestPlatformFromIdea } from './engine-bridge.js';
import { isTechnicalQuestion } from './messages.js';

export const MAX_QUESTIONS_PER_ROUND = 4;
export const MAX_ROUNDS = 3;

export function buildQuestions({ analysis, detected, idea, providerId } = {}) {
  const out = [];
  for (const q of (analysis?.questions || [])) {
    if (!q || isTechnicalQuestion(q.text)) continue;
    out.push({ id: String(q.id).slice(0, 40), text: String(q.text).slice(0, 240), options: (q.options || []).slice(0, 4).map(String), allowFreeText: q.allowFreeText !== false });
    if (out.length >= MAX_QUESTIONS_PER_ROUND) break;
  }
  if (!out.length) {
    const platform = providerId || suggestPlatformFromIdea(idea) || detected?.typeId;
    for (const q of platformQuestions(platform)) out.push(q);
  }
  return out.slice(0, MAX_QUESTIONS_PER_ROUND);
}

export function buildSuggestions({ analysis, detected } = {}) {
  const out = [];
  for (const s of (analysis?.suggestions || [])) {
    if (!s || isTechnicalQuestion(s.text)) continue;
    out.push({ id: String(s.id || 'suggestion-' + out.length).slice(0, 40), text: String(s.text).slice(0, 200), reason: String(s.reason || '').slice(0, 160) });
    if (out.length >= 2) break;
  }
  return out;
}

export function assumptionsFor({ analysis, detected, answers = {} } = {}) {
  const out = [...(analysis?.assumptions || [])].map(String).slice(0, 10);
  if (!out.length && detected?.subtypeName) out.push(`نوع محصول پیشنهادی: ${detected.subtypeName}`);
  for (const [k, v] of Object.entries(answers || {})) out.push(`${k}: ${String(v).slice(0, 80)}`);
  return [...new Set(out)].slice(0, 12);
}

export function shouldAsk({ questions, round, analysis }) {
  if (!questions.length) return false;
  if (round >= MAX_ROUNDS) return false;
  if (analysis?.readyToPlan && !questions.length) return false;
  return true;
}
