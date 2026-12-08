# {{NAME}} (Widget)

این subtype ساختار **Widget** دارد، نه Plugin معمولی:

- `manifest.json` شامل `widgetApi` و `containsWidget`
- entry مخصوص widget با API `figma.widget`
- build جدا با `npm run build` (JSX)

> Widget بدون مرحلهٔ build قابل بارگذاری نیست. اگر esbuild نصب نباشد، build و package با وضعیت BLOCKED ثبت می‌شوند.
