// Widget جدا از Plugin: JSX مخصوص widget با esbuild ساخته می‌شود.
import esbuild from 'esbuild';
await esbuild.build({
  entryPoints: ['src/widget.tsx'],
  bundle: true,
  target: 'es2020',
  format: 'iife',
  jsxFactory: 'widget.h',
  jsxFragment: 'widget.Fragment',
  outfile: 'code.js',
  logLevel: 'info',
});
