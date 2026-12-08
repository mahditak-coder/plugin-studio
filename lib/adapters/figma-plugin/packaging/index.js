// بسته‌بندی Figma: فقط فایل‌های لازم برای Import در Figma.
import { packProject } from '../../shared/pack.js';

export async function packageFigma({ slug, subtype }) {
  const include = ['manifest.json', 'code.js', 'ui.html', 'README.md'];
  const art = await packProject({ slug, fileName: `${slug}-figma-1.0.0.zip`, rootName: slug, include });
  return [art];
}
