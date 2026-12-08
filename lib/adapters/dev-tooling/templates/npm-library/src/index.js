// کتابخانهٔ نمونه: ساخت slug امن از متن فارسی/انگلیسی.
export function toSlug(input) {
  return String(input || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}
export const VERSION = '1.0.0';
