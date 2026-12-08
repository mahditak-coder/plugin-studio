// build دو خروجی ESM و CJS با esbuild.
import esbuild from 'esbuild';
await esbuild.build({ entryPoints: ['src/index.js'], bundle: true, format: 'esm', outfile: 'dist/index.mjs', platform: 'neutral', logLevel: 'info' });
await esbuild.build({ entryPoints: ['src/index.js'], bundle: true, format: 'cjs', outfile: 'dist/index.cjs', platform: 'neutral', logLevel: 'info' });
