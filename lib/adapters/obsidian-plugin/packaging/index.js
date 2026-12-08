// بسته‌بندی Obsidian: ZIP نصب دستی با پوشهٔ ریشهٔ plugin id.
import { packProject } from '../../shared/pack.js';

export async function packageObsidian({ slug }) {
  const art = await packProject({ slug, fileName: `${slug}-obsidian-1.0.0.zip`, rootName: slug, exclude: ['out/'] });
  return [art];
}
