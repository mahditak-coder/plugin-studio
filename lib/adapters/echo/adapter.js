// Adapter آزمایشی: فقط برای اثبات اینکه هسته به پلتفرم خاصی وابسته نیست.
// عمداً در config/project-types.json و UI ثبت نشده است.
import { BaseAdapter, result } from '../base-adapter.js';
import manifest from './manifest.json' with { type: 'json' };

export class EchoAdapter extends BaseAdapter {
  constructor() { super(manifest); this.id = manifest.id; this.version = manifest.version; }
  getMetadata() { return result({ ok: true, status: 'PASS', artifacts: [manifest] }); }
  getCapabilities() { return result({ ok: true, status: 'PASS', artifacts: [] }); }
  async validateEnvironment() { return result({ ok: true, status: 'PASS', message: 'echo environment' }); }
  async validateProjectInput({ slug } = {}) { return result({ ok: !!slug, status: slug ? 'PASS' : 'FAIL' }); }
  async createScaffold({ slug } = {}) { return result({ ok: true, status: 'PASS', artifacts: [`${slug}/echo.txt`] }); }
  async buildGenerationPrompt({ idea } = {}) { return result({ ok: true, status: 'PASS', artifacts: [{ prompt: String(idea || '') }] }); }
  async generate({ message } = {}) { return result({ ok: true, status: 'PASS', artifacts: [{ text: String(message || '') }] }); }
  async validate() { return result({ ok: true, status: 'PASS' }); }
  async test() { return result({ ok: true, status: 'PASS' }); }
  async preparePreview() { return result({ ok: true, status: 'NOT_RUN', message: 'preview not implemented in sample' }); }
  async package() { return result({ ok: true, status: 'NOT_RUN', message: 'package not implemented in sample' }); }
  getPublishTargets() { return result({ ok: true, status: 'PASS', artifacts: [] }); }
  async cleanup() { return result({ ok: true, status: 'PASS' }); }
}

export default EchoAdapter;
