// Builds the clickable preview from the real screens, with practice data in place of the server.
// Run "npm run build" first (it makes the styles), then: node preview/build.mjs <folder>
import { build } from 'esbuild';
import { cpSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';

const out = resolve(process.argv[2] ?? 'preview/out'), here = resolve('preview');
for (const d of ['media', 'kitchens', 'fonts']) mkdirSync(`${out}/${d}`, { recursive: true });
const fake = (n) => ({ path: `${here}/fake/${n}` });
await build({
  entryPoints: [`${here}/main.tsx`], outfile: `${out}/app.js`, bundle: true, minify: true, jsx: 'automatic', target: 'es2022', format: 'iife', define: { 'process.env.NODE_ENV': '"production"' }, alias: { '@': resolve('src') },
  plugins: [{ name: 'practice', setup(b) {
    b.onResolve({ filter: /(till|stock|people|kitchen)-actions$/ }, (a) => fake(`${a.path.split('/').pop()}.ts`));
    b.onResolve({ filter: /(admin|\.\.)\/actions$/ }, (a) => fake(a.importer.includes('libotech/') ? 'platform-actions.ts' : 'actions.ts'));
    b.onResolve({ filter: /^next\/|components\/live$/ }, () => fake('next.tsx'));
    b.onLoad({ filter: /src\/.*\.tsx$/ }, (a) => ({ loader: 'tsx', contents: readFileSync(a.path, 'utf8').replaceAll('`/media/', '`media/').replaceAll('`/kitchens/', '`kitchens/').replaceAll('href="/admin/till"', 'href="#till" onClick={() => void lockTill()}') }));
  } }],
});
const dir = '.next/static/chunks/';
let css = readFileSync(dir + readdirSync(dir).find((f) => f.endsWith('.css') && readFileSync(dir + f, 'utf8').includes('data-theme=platform')), 'utf8');
for (const [m, , f] of css.matchAll(/url\(([^)]*\/)?([\w.~-]+\.woff2?)\)/g)) { cpSync(`.next/static/media/${f}`, `${out}/fonts/${f}`); css = css.replace(m, `url(fonts/${f})`); }
writeFileSync(`${out}/site.css`, css);
for (const f of ['burger', 'single', 'wings', 'platter', 'fries', 'slaw', 'ginger', 'cola']) await sharp(`scripts/photos/${f}.jpg`).resize({ width: 480 }).webp({ quality: 76 }).toFile(`${out}/media/${f}.webp`);
cpSync('public/kitchens', `${out}/kitchens`, { recursive: true });
