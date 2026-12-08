// build سبک Figma: src/code.ts → code.js (esbuild)
import esbuild from 'esbuild';

await esbuild.build({
  entryPoints: ['src/code.ts'],
  bundle: true,
  target: 'es2020',
  format: 'iife',
  outfile: 'code.js',
  logLevel: 'info',
});
