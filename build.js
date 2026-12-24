import { build } from 'esbuild';
import { mkdir, rm, writeFile, copyFile, cp } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import projects from './src/projects/index.js';

const out = 'dist', site = 'https://lego.margio.uk';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
await rm(out, { recursive: true, force: true });
await mkdir(out + '/img', { recursive: true });
await copyFile('node_modules/@fontsource-variable/lexend/files/lexend-latin-wght-normal.woff2', out + '/lexend.woff2');
if (existsSync('src/img')) await cp('src/img', out + '/img', { recursive: true });
const css = await readFile('src/style.css', 'utf8');
const v = s => createHash('sha256').update(s).digest('hex').slice(0, 10);
await writeFile(`${out}/style.css`, css);
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path fill="#f0a3cb" d="M7 6h7v5h4V6h7v5h4v16H3V11h4z"/></svg>`;
await writeFile(`${out}/icon.svg`, icon);

const head = (title, desc, path, img) => `<!doctype html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><meta name="theme-color" content="#d5eaf2">
<link rel="canonical" href="${site}${path}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${site}${path}">${img ? `<meta property="og:image" content="${site}${img}">` : ''}
<link rel="icon" href="/icon.svg" type="image/svg+xml"><link rel="preload" href="/lexend.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/style.css?${v(css)}"></head>`;

// un ingresso per progetto; three.js e il visualizzatore finiscono in un file condiviso
const r = await build({
  entryPoints: Object.fromEntries(projects.map(p => [p.slug, `virtual:${p.slug}`])), outdir: out + '/js', entryNames: '[name]-[hash]', chunkNames: 'comune-[hash]',
  bundle: true, splitting: true, minify: true, format: 'esm', target: 'es2022', metafile: true,
  plugins: [{ name: 'progetti', setup(x) {
    x.onResolve({ filter: /^virtual:/ }, a => ({ path: a.path.slice(8), namespace: 'p' }));
    x.onLoad({ filter: /.*/, namespace: 'p' }, a => ({ contents: `import {start} from './src/viewer.js'; import p from './src/projects/${a.path}.js'; start(p);`, resolveDir: process.cwd() }));
  } }],
});
const entry = {}, shared = [];
for (const [f, m] of Object.entries(r.metafile.outputs)) { const u = f.slice(out.length); if (m.entryPoint) entry[m.entryPoint.replace(/^(p|virtual):/, '')] = u; else shared.push(u); }

for (const p of projects) {
  await mkdir(`${out}/${p.slug}`, { recursive: true });
  await writeFile(`${out}/${p.slug}/index.html`, `${head(p.title + ' – istruzioni passo passo', p.blurb, `/${p.slug}/`, `/img/${p.slug}.webp`).replace('</head>', shared.map(u => `<link rel="modulepreload" href="${u}">`).join('') + '</head>')}
<body><main class="build">
<nav class="bar" aria-label="Sito"><a href="/">← Tutti i progetti</a></nav>
<div class="stage"><canvas id="scena" role="img" aria-label="Modello 3D: ${esc(p.title)}. Trascina per girarlo."></canvas><button id="gira" type="button">Gira</button></div>
<section id="pannello" tabindex="-1" aria-live="polite"><noscript><h1>${esc(p.title)}</h1><ol>${p.steps.map(s => `<li><b>${esc(s.title)}.</b> ${esc(s.text)}</li>`).join('')}</ol></noscript></section>
<div class="nav"><button id="prev" type="button">Indietro</button><label class="mid"><span id="where"></span><input id="range" type="range" min="0" value="0" aria-label="Vai al passo"></label><button id="next" type="button">Avanti</button></div>
</main><script type="module" src="${entry[p.slug]}"></script></body></html>`);
}
await writeFile(`${out}/index.html`, `${head('I progetti LEGO di Margio', 'Istruzioni interattive per costruire con i mattoncini che abbiamo in casa.', '/', projects[0] && `/img/${projects[0].slug}.webp`)}
<body><main class="home"><header><h1>Cosa costruiamo oggi?</h1><p>Progetti LEGO fatti con i mattoncini che abbiamo in casa. Scegline uno e segui i passi in 3D.</p></header>
<ul class="projects">${projects.map(p => `<li><a class="card" href="/${p.slug}/"><img src="/img/${p.slug}.webp" alt="" width="1600" height="1000"><div><h2>${esc(p.title)}</h2><p>${esc(p.blurb)}</p><p class="meta">${p.steps.flatMap(s => s.parts).length} pezzi, ${p.steps.length} passi</p></div></a></li>`).join('')}
<li><div class="slot"><span>Qui va il prossimo progetto</span></div></li></ul></main>
<footer>LEGO® è un marchio del Gruppo LEGO, che non sponsorizza né approva questo sito. Smart è un marchio dei rispettivi titolari. Progetti fatti in casa.</footer></body></html>`);
await writeFile(`${out}/404.html`, `${head('Pagina non trovata', 'Pagina non trovata', '/404')}<body><main class="home"><header><h1>Questo pezzo non c’è</h1><p><a href="/">Torna ai progetti</a></p></header></main></body></html>`);
console.log('ok', projects.length, 'progetti');

// Il sito viaggia dentro il Worker: ogni file di dist/ diventa un modulo binario.
const { readdir } = await import('node:fs/promises');
await rm('worker', { recursive: true, force: true }); await mkdir('worker');
const files = (await readdir(out, { recursive: true, withFileTypes: true })).filter(f => f.isFile()).map(f => `${f.parentPath}/${f.name}`.slice(out.length)).sort();
let imports = '', map = '';
for (const [i, f] of files.entries()) {
  const buf = await readFile(out + f); await writeFile(`worker/f${i}.bin`, buf);
  imports += `import f${i} from './f${i}.bin';\n`; map += `  ${JSON.stringify(f)}: [f${i}, '"${v(buf)}"'],\n`;
}
await writeFile('worker/files.js', `${imports}export default {\n${map}};\n`);
await copyFile('src/worker.js', 'worker/index.js');
