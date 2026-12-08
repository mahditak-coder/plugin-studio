// موتور آزمایشی قطعی: فقط با PS_TEST_CONVERSATION_ENGINE=1 تزریق میشود.
const scenario = process.env.PS_TEST_SCENARIO || 'ok';
let analyzeCalls = 0;

export default {
  id: 'test-engine',
  async analyze({ idea, detected }) {
    if (this.id === 'test-engine' && scenario === 'bad-json' && analyzeCalls === 0) { analyzeCalls++; return 'not json'; }
    const text = String(idea || '');
    analyzeCalls++;
    const ambiguous = /خلاصه/.test(text) && !/وردپرس|تلگرام|بله|افزونه|ربات|مرورگر/.test(text);
    if (ambiguous) {
      return {
        summary: 'ایده روشن است ولی پلتفرم آن مشخص نیست.',
        missing: ['پلتفرم'],
        questions: [{ id: 'platform', text: 'کجا میخواهی از آن استفاده کنی؟', options: ['وردپرس', 'ربات تلگرام', 'افزونه مرورگر', 'ابزار خط فرمان'], allowFreeText: true }],
        suggestions: [], assumptions: [], readyToPlan: false,
      };
    }
    const bot = /ربات|پیامرسان|تلگرام|بله/.test(text);
    return {
      summary: `برداشت استودیو: ${text.slice(0, 90)}.`,
      missing: bot ? ['پیامرسان', 'روش پرداخت'] : [],
      questions: bot
        ? [{ id: 'messenger', text: 'کدام پیامرسان؟', options: ['تلگرام', 'بله', 'ایتا'], allowFreeText: true },
           { id: 'payment', text: 'پرداخت هم لازم است؟', options: ['بله', 'خیر'], allowFreeText: false }]
        : [],
      suggestions: [],
      assumptions: detected?.subtypeName ? [`نوع پیشنهادی: ${detected.subtypeName}`] : [],
      readyToPlan: !bot,
      invalidRaw: scenario === 'bad-json' && analyzeCalls === 1,
    };
  },
  async runPipeline({ slug, buildSteps = [] }) {
    const done = new Set(buildSteps.filter((s) => s.status === 'PASS').map((s) => s.name));
    const failFix = scenario === 'fix-once' && !done.has('fix');
    const failAlways = scenario === 'always-fail';
    const big = scenario === 'big';
    const names = big ? ['scaffold', 'generate', 'validate', 'test', 'ui', 'packaging', 'final'] : ['scaffold', 'generate', 'validate', 'test', 'fix', 'package', 'preview'];
    const steps = [];
    for (const name of names) {
      if (done.has(name)) { steps.push({ name, status: 'PASS', detail: 'انجامشده' }); continue; }
      let status = 'PASS', detail = 'انجام شد';
      if (name === 'scaffold') detail = '۲۴ فایل ساخته شد.';
      if (name === 'generate') detail = 'کد ساخته شد.';
      if (name === 'validate' || name === 'test') detail = '۱۸ بررسی قبول شد.';
      if (name === 'fix') { status = failFix ? 'FAIL' : 'PASS'; detail = failFix ? 'یک خطا پیدا شد و دوباره تلاش میشود.' : 'خطاها اصلاح شدند.'; }
      if (name === 'package') detail = 'فایل نصب آماده شد.';
      if (name === 'preview') detail = 'پیشنمایش آماده است.';
      if (failAlways && name === 'test') { status = 'FAIL'; detail = 'خطای عمدی تست.'; }
      steps.push({ name, status, detail });
      if (status === 'FAIL') break;
    }
    return { steps, message: steps.some((s) => s.status === 'FAIL') ? 'ساخت متوقف شد' : 'ساخت تمام شد' };
  },
};
