// انتخاب provider بر اساس تنظیمات پروژه.
const { config } = require('../config');
function getProvider(cfg = config()) {
  if (cfg.provider === 'telegram') return require('./telegram').create({ token: cfg.token });
  if (cfg.provider === 'bale') return require('./bale').create({ token: cfg.token });
  if (cfg.provider === 'eitaa') return require('./eitaa').create({ token: cfg.token });
  if (cfg.provider === 'generic-http-webhook') return require('./generic').create({ token: cfg.token });
  throw new Error('provider ناشناخته');
}
module.exports = { getProvider };
