// Bale: سازگار با API تلگرام در حد امکان؛ baseUrl قابل تنظیم. پرداخت PARTIAL است.
const telegram = require('./telegram');

function create({ token, baseUrl } = {}) {
  const base = baseUrl || process.env.BALE_BASE_URL || 'https://tapi.bale.ai';
  const inner = telegram.create({ token, baseUrl: base });
  return {
    ...inner,
    id: 'bale',
    baseUrl: base,
    async requestMoney() { throw new Error('پرداخت بله در این نسخه پیاده نشده است (PARTIAL)'); },
  };
}
module.exports = { create };
