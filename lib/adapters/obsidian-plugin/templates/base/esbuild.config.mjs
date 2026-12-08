// build سبک Obsidian: src/main.ts → main.js
import esbuild from 'esbuild';
import process from 'node:process';

const production = process.argv[2] === 'production';
const ctx = await esbuild.context({
  entryPoints: ['src/main.ts'],
  bundle: true,
  external: ['obsidian', 'electron', '@codemirror/*', '@lezer/*'],
  format: 'cjs',
  target: 'es2018',
  logLevel: 'info',
  sourcemap: production ? false : 'inline',
  treeShaking: true,
  outfile: 'main.js',
});
if (production) { await ctx.rebuild(); await ctx.dispose(); } else { await ctx.watch(); }
