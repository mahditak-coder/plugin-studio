# راهنمای ساخت Adapter

Studio Core به پلتفرم مقصد (وردپرس، مرورگر، VS Code و…) وابسته نیست. هر پلتفرم توسط یک Adapter پیاده میشود.

## قرارداد

هر Adapter باید از `BaseAdapter` (`lib/adapters/base-adapter.js`) ارثبری کند و این متدها را پیاده نماید:

| متد | وظیفه |
|---|---|
| `getMetadata()` | اطلاعات شناسایی و نسخه |
| `getCapabilities()` | قابلیتهای قابلارائه |
| `validateEnvironment()` | بررسی ابزارهای لازم (با spawn و shell:false) |
| `validateProjectInput()` | اعتبارسنجی slug و ورودیها |
| `createScaffold()` | کپی قالب داخل پوشهٔ پروژه |
| `buildGenerationPrompt()` | ساخت پرومپت از Build Plan و ایده |
| `generate()` | تولید کد با OpenCode (نشست مستقل پروژه) |
| `validate()` | بررسی ساختاری و سینتکس |
| `test()` | تستهای پلتفرم |
| `preparePreview()` | آمادهسازی محیط پیشنمایش |
| `package()` | بستهبندی نهایی و محاسبهٔ SHA-256 |
| `getPublishTargets()` | مقصدهای انتشار (مثلاً GitHub) |
| `cleanup()` | پاکسازی فایلهای موقتی همان پروژه |

تمام متدها باید ساختار استاندارد برگردانند:

```js
{
  ok: true,
  status: 'PASS' | 'FAIL' | 'BLOCKED' | 'NOT_RUN' | 'RUNNING',
  message: 'توضیح کوتاه',
  details: [],
  artifacts: [],
  errors: []
}
```

(`result()` در `base-adapter.js` این ساختار را میسازد.)

## مراحل اضافهکردن Adapter

1. پوشهٔ `lib/adapters/<id>/` بساز و `manifest.json` و `adapter.js` در آن قرار بده.
2. کلاس Adapter را از `BaseAdapter` مشتق کن و تمام متدها را پیاده کن.
3. در `lib/core/orchestrator.js` در نقشهٔ `adapters`، شناسهٔ Adapter را به factory آن متصل کن.
4. نوع خروجی را در `config/project-types.json` با `adapter: "<id>"` و `enabled: true` ثبت کن.
5. قابلیتها را در `config/capabilities.json` با فیلد `targets` مشخص کن.
6. تست قرارداد را اجرا کن:

```bash
node -e "import('./lib/adapters/echo/adapter.js').then(async m=>{const {checkContract}=await import('./lib/adapters/base-adapter.js');console.log(checkContract(new m.EchoAdapter()))})"
```

## قوانین امنیتی

- Adapter هیچ فرمان دلخواری را از رابط دریافت نمیکند؛ تمام spawnها آرایهای و `shell:false`اند.
- تمام مسیرها با `safeJoin` به پوشهٔ همان پروژه محدود میشوند؛ مسیر مطلق، `..` و symlink رد میشوند.
- `.env`، متغیرهای محیطی، chat.json و لاگ داخلی هرگز وارد ZIP، چت یا پیشنمایش نمیشوند.
- عملیات مهم در `activity.json` ثبت میشوند و وضعیتها در `studio.project.json` و `jobs.json` پایداراند.

## نمونهٔ آزمایشی

`lib/adapters/echo/` یک Adapter حداقلی است که فقط قرارداد را اثبات میکند. عمداً در رجیستری انواع و رابط عمومی ثبت نشده و نباید بهعنوان قابلیت کاربری نمایش داده شود.
