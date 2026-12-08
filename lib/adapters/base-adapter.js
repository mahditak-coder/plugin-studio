// قرارداد واحد Adapterها. هسته فقط این رابط را میشناسد، نه پلتفرم مقصد را.
export const RESULT_STATUSES = ['PASS', 'FAIL', 'BLOCKED', 'NOT_RUN', 'RUNNING'];

export function result({ ok = false, status = 'NOT_RUN', message = '', details = [], artifacts = [], errors = [] } = {}) {
  return {
    ok: !!ok,
    status: RESULT_STATUSES.includes(status) ? status : 'NOT_RUN',
    message: String(message || '').slice(0, 4000),
    details: Array.isArray(details) ? details : [],
    artifacts: Array.isArray(artifacts) ? artifacts : [],
    errors: Array.isArray(errors) ? errors : [],
  };
}

export class BaseAdapter {
  constructor(meta = {}) { this.meta = meta; }
  getMetadata() { return result({ status: 'PASS', ok: true, artifacts: [this.meta] }); }
  getCapabilities() { return result({ status: 'NOT_RUN', message: 'پیادهسازی نشده است' }); }
  async validateEnvironment() { return result({ status: 'NOT_RUN', message: 'پیادهسازی نشده است' }); }
  async validateProjectInput() { return result({ status: 'NOT_RUN', message: 'پیادهسازی نشده است' }); }
  async createScaffold() { return result({ status: 'NOT_RUN', message: 'پیادهسازی نشده است' }); }
  async buildGenerationPrompt() { return result({ status: 'NOT_RUN', message: 'پیادهسازی نشده است' }); }
  async generate() { return result({ status: 'NOT_RUN', message: 'پیادهسازی نشده است' }); }
  async validate() { return result({ status: 'NOT_RUN', message: 'پیادهسازی نشده است' }); }
  async test() { return result({ status: 'NOT_RUN', message: 'پیادهسازی نشده است' }); }
  async preparePreview() { return result({ status: 'NOT_RUN', message: 'پیادهسازی نشده است' }); }
  async package() { return result({ status: 'NOT_RUN', message: 'پیادهسازی نشده است' }); }
  getPublishTargets() { return result({ status: 'NOT_RUN', message: 'پیادهسازی نشده است' }); }
  async cleanup() { return result({ status: 'NOT_RUN', message: 'پیادهسازی نشده است' }); }
}

export const CONTRACT_METHODS = [
  'getMetadata', 'getCapabilities', 'validateEnvironment', 'validateProjectInput', 'createScaffold',
  'buildGenerationPrompt', 'generate', 'validate', 'test', 'preparePreview', 'package',
  'getPublishTargets', 'cleanup',
];

export function checkContract(instance) {
  const missing = CONTRACT_METHODS.filter((m) => typeof instance?.[m] !== 'function');
  return { ok: missing.length === 0, missing };
}
