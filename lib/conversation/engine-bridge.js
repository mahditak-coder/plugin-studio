// پل عمومی به رجیستریها و OpenAIisi; بدون Two-way dependency به Adapter.
import { planPreview } from '../core/orchestrator.js';
import { detectRecipes } from '../ai/registry.js';
import { suggestProvider, listProviders } from '../adapters/messaging-bot/providers.js';
import * as realEngine from './real-engine.js';

export { planPreview, detectRecipes };

let injected = null;
export function setTestEngine(engine) {
  if (process.env.PS_TEST_CONVERSATION_ENGINE !== '1') throw new Error('موتور آزمایشی فقط در تست قابل تزریق است');
  injected = engine;
}
export function clearTestEngine() { injected = null; }

// پیشفرض، موتور واقعی OpenCode است. موتور آزمایشی فقط با تزریق صریح در تست جایگزین میشود.
export function getEngine() {
  if (injected) return injected;
  return realEngine;
}
export function isTestEngineActive() { return !!injected; }

export function suggestPlatformFromIdea(idea) {
  const text = String(idea || '').toLowerCase();
  const p = suggestProvider(text);
  if (p) return p;
  if (/بلاک|گوتنبرگ/.test(text)) return 'browser';
  if (/دستور ترمینال|خط فرمان/.test(text)) return 'dev-tooling';
  if (/پلاگین|افزونه/.test(text)) return 'wordpress';
  return null;
}

export function platformQuestions(platform) {
  if (platform === 'messaging-bot') return [{
    id: 'messenger', text: 'کدام پیامرسان را میخواهی؟', options: ['تلگرام', 'بله', 'ایتا', 'دیگر'], allowFreeText: true,
  }];
  if (platform === 'browser') return [{
    id: 'browsers', text: 'کدام مرورگرها؟', options: ['Chrome', 'Edge', 'Firefox'], allowFreeText: false,
  }];
  return [];
}

export { listProviders };
