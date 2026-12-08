// سرور استودیو: فقط 127.0.0.1، بدون CORS باز، محافظت CSRF و سرو فایلهای UI.
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './lib/config.js';
import { bus } from './lib/events.js';
import { newCsrfToken, constantTimeEqual } from './lib/util.js';
import { installRoutes } from './lib/routes.js';

const app = express();
app.disable('x-powered-by');

app.use((req, res, next) => {
  const host = String(req.headers.host || '').split(':')[0].toLowerCase();
  if (!config.allowedHosts.includes(host)) return res.status(403).json({ error: 'Host مجاز نیست' });
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'unsafe-inline' https://playground.wordpress.net; " +
    "frame-src https://playground.wordpress.net; style-src 'self' 'unsafe-inline' " +
    "https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; " +
    "img-src 'self' data: https://playground.wordpress.net; connect-src 'self' https://playground.wordpress.net");
  next();
});

app.use(express.json({ limit: '1mb' }));

function cookieValue(header, key) {
  for (const part of String(header || '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === key) return decodeURIComponent(v.join('='));
  }
  return null;
}

app.use((req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.headers.origin;
  if (origin && !config.allowedOrigins.includes(origin)) return res.status(403).json({ error: 'Origin مجاز نیست' });
  const cookie = cookieValue(req.headers.cookie, 'ps_csrf');
  const header = String(req.headers['x-csrf-token'] || '');
  if (!cookie || !constantTimeEqual(cookie, header)) return res.status(403).json({ error: 'CSRF token نامعتبر است' });
  next();
});

app.get('/api/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();
  res.write(': connected\n\n');
  const send = (payload) => res.write(`data: ${JSON.stringify(payload)}\n\n`);
  bus.on('progress', send);
  const ping = setInterval(() => res.write(': ping\n\n'), 20000);
  req.on('close', () => { clearInterval(ping); bus.off('progress', send); });
});

installRoutes(app);

app.get('/', (req, res) => {
  let token = cookieValue(req.headers.cookie, 'ps_csrf');
  if (!token) {
    token = newCsrfToken();
    res.setHeader('Set-Cookie', `ps_csrf=${token}; HttpOnly; SameSite=Strict; Path=/`);
  }
  const html = fs.readFileSync(path.join(config.publicDir, 'index.html'), 'utf8')
    .replace('__CSRF_TOKEN__', token)
    .replace('__STUDIO_URL__', config.url);
  res.type('html').send(html);
});

app.use(express.static(config.publicDir, { index: false, dotfiles: 'deny' }));
app.use((err, req, res, next) => {
  console.error('[studio]', err);
  if (!res.headersSent) res.status(500).json({ error: 'خطای داخلی سرور' });
});

const server = app.listen(config.port, config.hostname, () => {
  console.log(`Plugin Studio: ${config.url}`);
  console.log('فقط لوپبک. مرورگر گوشی را به این آدرس ببرید.');
});
server.keepAliveTimeout = 65000;
server.headersTimeout = 66000;
server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    const alt = config.port + 1;
    console.error(`پورت ${config.port} اشغال است. پیشنهاد: PORT=${alt} npm start سپس http://127.0.0.1:${alt}`);
  } else console.error(e);
  process.exitCode = 1;
});
