// bundle اکشن تا dist در مخزن قابل commit باشد و اجرا به node_modules نیاز نداشته باشد.
import esbuild from 'esbuild';
await esbuild.build({
  entryPoints: ['src/main.js'],
  bundle: true,
  platform: 'node',
  target: 'node20',
  external: ['@actions/core'],
  outfile: 'dist/index.js',
  logLevel: 'info',
});
