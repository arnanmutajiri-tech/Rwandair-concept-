// After each build: stamp js/app.js and style.css in index.html with a content hash,
// so browsers never keep an old copy (those files are cached for a year).
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const h = (f) => createHash('sha256').update(readFileSync(f)).digest('hex').slice(0, 10);
const page = 'site/index.html';
let html = readFileSync(page, 'utf8');
html = html.replace(/js\/app\.js(\?v=\w+)?"/g, `js/app.js?v=${h('site/js/app.js')}"`)
           .replace(/href="style\.css(\?v=\w+)?"/g, `href="style.css?v=${h('site/style.css')}"`);
writeFileSync(page, html);
