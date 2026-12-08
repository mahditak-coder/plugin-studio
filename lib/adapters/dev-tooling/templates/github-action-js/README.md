# {{NAME}}

اکشن GitHub برای شمارش اندازهٔ تغییرات PR.

## استفاده

```yaml
- uses: owner/repo@v1
  with:
    max-lines: '500'
    github-token: ${{ secrets.GITHUB_TOKEN }}
```

## چرا dist commit می‌شود؟

اجرای اکشن نباید در زمان اجرا `npm install` کند. `dist/index.js` با esbuild ساخته و commit می‌شود:
```bash
npm install
npm run build
```

## مجوزها

`github-token` فقط برای برچسب‌گذاری لازم است؛ با `permissions: pull-requests: write` حداقلی نگه دارید.

> runtime `node20` فرض شده است، چون دسترسی به مستندات رسمی در این محیط برقرار نبود. قبل از انتشار مقدار `runs.using` را با مستندات فعلی GitHub بررسی کنید.
