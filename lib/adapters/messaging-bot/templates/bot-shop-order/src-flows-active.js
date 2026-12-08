// فروشگاه: کاتالوگ، سبد و ثبت سفارش چندمرحله‌ای.
const PRODUCTS = [{ id: 1, name: 'محصول نمونه A', price: 250000 }, { id: 2, name: 'محصول نمونه B', price: 480000 }];
async function handle(ctx) {
  const s = ctx.session;
  s.cart = Array.isArray(s.cart) ? s.cart : [];
  const cmd = ctx.command?.command;
  if (cmd === 'catalog') {
    return ctx.reply('کاتالوگ:\n' + PRODUCTS.map((p) => `#${p.id} ${p.name} · ${p.price} تومان`).join('\n'), { keyboard: PRODUCTS.map((p) => [{ text: `خرید ${p.name}`, callback_data: `buy:${p.id}` }]) });
  }
  if (ctx.event.type === 'callback' && ctx.event.data.startsWith('buy:')) {
    const p = PRODUCTS.find((x) => x.id === Number(ctx.event.data.split(':')[1]));
    if (!p) return ctx.reply('محصول یافت نشد.');
    s.cart.push(p); ctx.saveSession(s);
    return ctx.reply(`${p.name} به سبد اضافه شد. /cart`);
  }
  if (cmd === 'cart') {
    const total = s.cart.reduce((a, b) => a + b.price, 0);
    return ctx.reply(s.cart.length ? s.cart.map((p) => `- ${p.name}: ${p.price}`).join('\n') + `\nجمع: ${total} تومان\n/checkout` : 'سبد خالی است. /catalog');
  }
  if (cmd === 'checkout') {
    if (!s.cart.length) return ctx.reply('سبد خالی است.');
    s.step = 'name'; ctx.saveSession(s);
    return ctx.reply('نام و نام خانوادگی را بنویسید:');
  }
  if (s.step === 'name') { s.name = String(ctx.event.text || '').slice(0, 80); s.step = 'phone'; ctx.saveSession(s); return ctx.reply('شمارهٔ موبایل را بنویسید:'); }
  if (s.step === 'phone') {
    const phone = String(ctx.event.text || '');
    if (!/^09\d{9}$/.test(phone)) return ctx.reply('شمارهٔ موبایل نامعتبر است؛ مثال: 09121234567');
    const orderId = `ORD-${Date.now().toString(36).toUpperCase()}`;
    s.orders = Array.isArray(s.orders) ? s.orders : [];
    s.orders.push({ orderId, name: s.name, phone, items: s.cart, at: Date.now() });
    s.cart = []; s.step = null; ctx.saveSession(s);
    if (ctx.isAdmin) await ctx.reply(`سفارش جدید ${orderId}`);
    return ctx.reply(`سفارش ${orderId} ثبت شد. برای پیگیری با پشتیبانی تماس بگیرید.`);
  }
  return ctx.reply('فروشگاه: /catalog · /cart · /checkout');
}
module.exports = { handle };
