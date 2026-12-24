// Uso: node scripts/shoot.mjs <slug>  →  immagine della card in src/img e tutti i passi in shots/
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const slug = process.argv[2], S = `/${slug}/`, T = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2' };
const s = http.createServer((q, r) => { let p = 'dist' + q.url.split('?')[0]; if (p.endsWith('/')) p += 'index.html'; try { r.setHeader('content-type', T[p.split('.').pop()]); r.end(fs.readFileSync(p)); } catch { r.statusCode = 404; r.end(); } }).listen(8123);
const b = await chromium.launch(), errs = []; fs.mkdirSync('shots', { recursive: true });
const open = async (o, path) => { const g = await (await b.newContext({ reducedMotion: 'reduce', ...o })).newPage(); g.on('pageerror', e => errs.push(e.message)); await g.goto('http://localhost:8123' + path); await g.waitForTimeout(1000); return g; };
let g = await open({ viewport: { width: 800, height: 500 }, deviceScaleFactor: 2 }, S + '#finito');
await g.addStyleTag({ content: 'body{background:transparent!important}.build{display:block!important}.stage{position:fixed!important;inset:0;z-index:9}#gira,#pannello,.bar,.nav{display:none!important}' });
await g.waitForTimeout(600); await g.screenshot({ path: `shots/card.png`, omitBackground: true });
const n = +(await g.getAttribute('#range', 'max'));
await Promise.all([0, 1, 2].map(async w => { const q = await open({ viewport: { width: 1280, height: 800 } }, S); for (let i = 0; i <= n; i++) { if (i % 3 === w) { await q.waitForTimeout(250); await q.screenshot({ path: `shots/${String(i).padStart(2, '0')}.png` }); } if (i < n) await q.click('#next'); } }));
for (const [f, p] of [['home', '/'], ['m0', S], ['m4', S + '#passo-4']]) { const q = await open({ viewport: { width: 390, height: 760 }, isMobile: true, hasTouch: true }, p); await q.screenshot({ path: `shots/${f}.png`, fullPage: f === 'home' }); }
g = await open({ viewport: { width: 1280, height: 800 } }, '/'); await g.screenshot({ path: 'shots/homed.png', fullPage: true });
console.log('errori', errs); await b.close(); s.close();

const { execFileSync } = await import('child_process');
execFileSync('python3', ['-c', `
from PIL import Image
i=Image.open('shots/card.png');c=i.crop(i.getbbox());w,h=1600,1000
k=min(w/c.width,h/c.height);c=c.resize((int(c.width*k),int(c.height*k)),3)
o=Image.new('RGBA',(w,h));o.paste(c,((w-c.width)//2,(h-c.height)//2));o.save('src/img/${slug}.webp',quality=90,method=6,use_sharp_yuv=True)`]);
