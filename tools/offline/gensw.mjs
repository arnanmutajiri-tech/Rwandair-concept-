// Gives a static site its offline copy: writes sw.js and js/pwa.js and links pwa.js in every page.
// Run after ANY change to the site's files, as the last step:  node gensw.mjs <site folder>
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(process.argv[2] || 'site');
if (!fs.existsSync(path.join(root, 'index.html'))) { console.error('No index.html in ' + root); process.exit(1); }
const hash = b => crypto.createHash('sha256').update(b).digest('hex').slice(0, 10);
const LIMIT = 30e6; // films and comics are only saved ahead of time when they come to less than this

const skipDir = new Set(['node_modules', 'tools', 'src']);
const skip = /(^|\/)(README|LICENSE|package)[^/]*$|\.(md|map|toml|zip)$|LICENSE|^(sw\.js|vercel\.json|_headers|robots\.txt|sitemap\.xml)$/i;
const walk = d => fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)).flatMap(f => {
  if (f.name.startsWith('.') || f.isSymbolicLink()) return [];
  const p = path.join(d, f.name);
  return f.isDirectory() ? (skipDir.has(f.name) ? [] : walk(p)) : [path.relative(root, p).split(path.sep).join('/')];
});
const read = p => fs.readFileSync(path.join(root, p));
const pages = walk(root).filter(p => p.endsWith('.html')).map(p => read(p).toString()).join('\n');
// a comic page shown on a web page itself, or a very short clip, counts as a picture
const group = p => /\.(mp4|webm|mov|mp3|wav|m4a|ogg)$/i.test(p) ? (read(p).length < 500e3 ? 'p' : 'x')
  : p.startsWith('comics/') && !pages.includes(p) ? 'x'
  : /\.(webp|jpe?g|png|gif|avif)$/i.test(p) ? 'p' : /\.pdf$/i.test(p) ? 'd' : 'c';

const big = walk(root).filter(p => !skip.test(p) && group(p) === 'x' && !/-[mt]\.\w+$/.test(p)).reduce((n, p) => n + read(p).length, 0);
const pwa = fs.readFileSync(path.join(here, 'pwa.js'), 'utf8').replace('__BIG__', String(big > 0 && big < LIMIT));
fs.mkdirSync(path.join(root, 'js'), { recursive: true });
fs.writeFileSync(path.join(root, 'js/pwa.js'), pwa);
// the TV remote (see /mnt/project-files/tv/README.md): asleep everywhere except on a TV
const tv = fs.existsSync(path.join(here, 'tv.js')) && ['tv.js', 'tv.css'].map(f => { const b = fs.readFileSync(path.join(here, f)); fs.writeFileSync(path.join(root, 'js', f), b); return b; });
for (const p of walk(root).filter(p => p.endsWith('.html'))) {
  const up = '../'.repeat(p.split('/').length - 1);
  const old = read(p).toString();
  let html = old.replace(/[ \t]*<script[^>]*js\/pwa\.js[^>]*><\/script>\n?/g, '')
    .replace(/<\/body>/i, `<script src="${up}js/pwa.js?v=${hash(pwa)}" defer></script>\n</body>`);
  html = html.replace(/[ \t]*<script[^>]*js\/tv\.js[^>]*><\/script>\n?/g, '');
  if (tv) html = html.replace(/<\/head>/i, `<script src="${up}js/tv.js?v=${hash(tv.join())}"></script>\n</head>`);
  if (html !== old) fs.writeFileSync(path.join(root, p), html);
}

const files = {}, seen = [];
for (const p of walk(root)) if (!skip.test(p)) { files[p] = [hash(read(p)), group(p)]; seen.push(p + files[p][0]); }
let cfg = {};
try { cfg = JSON.parse(read('vercel.json')); } catch { /* none */ }
const tpl = fs.readFileSync(path.join(here, 'sw.tpl.js'), 'utf8');
const lines = '{\n' + Object.entries(files).map(([p, v]) => JSON.stringify(p) + ': ' + JSON.stringify(v)).join(',\n') + '\n}';
const put = { NAME: 'arnan', VERSION: hash(seen.join() + tpl), CLEAN: String(!!cfg.cleanUrls), OLD: "['ag-core-', 'ag-comics-', 'f1-core-', 'f1-video-']", FILES: lines };
fs.writeFileSync(path.join(root, 'sw.js'), tpl.replace(/__(NAME|VERSION|CLEAN|OLD|FILES)__/g, (_, k) => put[k]));
const n = g => Object.values(files).filter(v => v[1] === g).length;
console.log(`offline copy ${put.VERSION}: ${n('c')} pages/code/fonts, ${n('p')} pictures, ${n('d')} documents, ${n('x')} big files`);
