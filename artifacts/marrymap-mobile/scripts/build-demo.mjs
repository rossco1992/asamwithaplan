#!/usr/bin/env node
/**
 * Static web export of the mobile app in demo mode (sample data, no Clerk /
 * Postgres / OpenAI). Output is a hostable folder — serve with any static
 * file server, or open via `pnpm demo` for the live Metro preview.
 *
 *   node scripts/build-demo.mjs [outputDir]
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.resolve(process.argv[2] ?? path.join(projectRoot, 'dist-demo'));

const APP_NAME = 'A Sam with a Plan — Preview';
const SHORT_NAME = 'Sam Preview';
const BACKGROUND = '#faf9f5';
const THEME = '#faf9f5';

const env = {
  ...process.env,
  CI: '1',
  EXPO_NO_TELEMETRY: '1',
  EXPO_PUBLIC_DEMO_MODE: '1',
  // Never used in demo mode (Clerk is not mounted), but Expo may still read it.
  EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY:
    process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY || 'pk_demo_unused',
};

rmSync(outDir, { recursive: true, force: true });
mkdirSync(path.dirname(outDir), { recursive: true });

console.log(`build-demo: exporting the demo web app to ${outDir}`);
const expoBin = path.join(projectRoot, 'node_modules', '.bin', 'expo');
const result = spawnSync(
  existsSync(expoBin) ? expoBin : 'npx',
  existsSync(expoBin)
    ? ['export', '--platform', 'web', '--output-dir', outDir]
    : ['expo', 'export', '--platform', 'web', '--output-dir', outDir],
  { cwd: projectRoot, env, stdio: 'inherit' },
);
if (result.status !== 0) process.exit(result.status ?? 1);

const manifest = {
  name: APP_NAME,
  short_name: SHORT_NAME,
  description: 'Browser preview of A Sam with a Plan with sample wedding data.',
  start_url: '/',
  scope: '/',
  display: 'standalone',
  orientation: 'portrait',
  background_color: BACKGROUND,
  theme_color: THEME,
  icons: [
    { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
  ],
};
writeFileSync(path.join(outDir, 'manifest.webmanifest'), `${JSON.stringify(manifest, null, 2)}\n`);

const indexPath = path.join(outDir, 'index.html');
if (!existsSync(indexPath)) {
  console.error('build-demo: expo export did not produce index.html');
  process.exit(1);
}
let html = readFileSync(indexPath, 'utf8');
const head = [
  `<meta name="theme-color" content="${THEME}" />`,
  `<meta name="description" content="${manifest.description}" />`,
  '<link rel="manifest" href="/manifest.webmanifest" />',
  '<meta name="apple-mobile-web-app-capable" content="yes" />',
  '<meta name="mobile-web-app-capable" content="yes" />',
].join('\n    ');
html = html
  .replace(/<title>[^<]*<\/title>/, `<title>${APP_NAME}</title>`)
  .replace(
    /<meta name="viewport"[^>]*>/,
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, maximum-scale=1" />',
  )
  .replace('</head>', `    ${head}\n  </head>`);
writeFileSync(indexPath, html);

// SPA fallback helper for static hosts that support a 404.html convention.
writeFileSync(path.join(outDir, '404.html'), html);

console.log('build-demo: done.');
console.log('  Serve:  npx serve dist-demo  (or any static file server)');
console.log('  Dev:    pnpm demo');
