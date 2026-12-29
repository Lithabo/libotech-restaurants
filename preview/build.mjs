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
  entryPoints: [`${here}/main.tsx`], outfile: `${out}/app.js`, bundle: true, minify: true, jsx: 'automatic', target: 'es2022', format: 'iife', loader: { '.png': 'dataurl' }, define: { 'process.env.NODE_ENV': '"production"' }, alias: { '@': resolve('src') },
  plugins: [{ name: 'practice', setup(b) {
    b.onResolve({ filter: /(till|stock|people|kitchen)-actions$/ }, (a) => fake(`${a.path.split('/').pop()}.ts`));
    b.onResolve({ filter: /(admin|\.\.)\/actions$/ }, (a) => fake(a.importer.includes('(store)') ? 'store-actions.ts' : a.importer.includes('libotech/') ? 'platform-actions.ts' : 'actions.ts'));
    b.onResolve({ filter: /^next\/|components\/live$/ }, () => fake('next.tsx'));
    b.onLoad({ filter: /src\/.*\.tsx$/ }, (a) => ({ loader: 'tsx', contents: readFileSync(a.path, 'utf8').replaceAll('`/media/${t.logoImageId}`', 't.logoImageId!').replaceAll('/media/${', 'media/${').replaceAll('`/kitchens/', '`kitchens/').replaceAll('href="/admin/till"', 'href="#till" onClick={() => void lockTill()}') }));
  } }],
});
const dir = '.next/static/chunks/';
let css = readFileSync(dir + readdirSync(dir).find((f) => f.endsWith('.css') && readFileSync(dir + f, 'utf8').includes('data-theme=platform')), 'utf8');
for (const [m, , f] of css.matchAll(/url\(([^)]*\/)?([\w.~-]+\.woff2?)\)/g)) { cpSync(`.next/static/media/${f}`, `${out}/fonts/${f}`); css = css.replace(m, `url(fonts/${f})`); }
writeFileSync(`${out}/site.css`, css);
const small = ['burger', 'single', 'wings', 'platter', 'fries', 'slaw', 'ginger', 'cola', 'starter', 'kota', 'family', 'bunny', 'chips', 'chicken-chips', 'chicken-rice', 'chicken-salad', 'chicken-box', 'chicken-tray', 'hot-wings', 'chicken-curry', 'mutton-curry', 'hot-chips'];
for (const f of small) await sharp(`scripts/photos/${f}.jpg`).resize({ width: 640 }).webp({ quality: 78 }).toFile(`${out}/media/${f}.webp`);
for (const [f, width] of [['hero-grill.jpg', 1800], ['promo-wings.jpg', 1260], ['promo-kota.jpg', 1260], ['kota-cut.webp', 900], ['hero-chicken.jpg', 1800], ['promo-chicken.jpg', 1260]]) await sharp(`scripts/photos/${f}`).resize({ width, withoutEnlargement: true }).webp({ quality: 78 }).toFile(`${out}/media/${f.split('.')[0]}.webp`);
cpSync('public/kitchens', `${out}/kitchens`, { recursive: true });
