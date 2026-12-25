# lego.margio.uk

Raccolta di progetti LEGO con istruzioni 3D passo passo, per un bambino e un genitore. Testi in italiano, brevi e concreti. Il committente vuole autonomia: un progetto nuovo va dall'idea alla pubblicazione senza chiedere conferme.

## Comandi

- `npm ci`, poi `npm test`: verifica che ogni progetto sia costruibile.
- `npm run build`: genera `dist/` e il Worker in `worker/`.
- `node scripts/shoot.mjs <slug>`: dopo una build, crea `src/img/<slug>.webp` e fotografa tutti i passi in `shots/`. Serve Playwright con Chromium, e Python con Pillow. Poi rifai la build.
- `npm run deploy`: test, build e pubblicazione del Worker Cloudflare `lego-margio` sul dominio `lego.margio.uk`.

## Aggiungere un progetto

1. Leggi `docs/inventario.md` e guarda `docs/mucchio.jpg`: si usano solo pezzi che ci sono davvero.
2. Crea `src/projects/<slug>.js` partendo da uno esistente e aggiungilo in cima a `src/projects/index.js`.
3. `npm test`, build, `shoot.mjs`, poi guarda ogni passo: il test dice se si monta, non se somiglia a qualcosa.
4. Controlla che i testi dei passi corrispondano al modello (file libere, lati, ordine).
5. Pubblica e aggiorna `docs/inventario.md`.

## Modello

- Coordinate: `x` lunghezza (davanti = x alto), `z` larghezza (destra = z alto), `y` in piastrine (mattoncino = 3, piastra = 1). Un bottoncino vale 1, una piastrina 0,4.
- Un pezzo: `{kind, color, x, z, y, w, d}`. Tipi e colori in `src/parts.js`, geometrie in `src/model3d.js`.
- `under: true`: si aggancia da sotto (passo "capovolgi").
- Asse con ruote: raggio 1,5, centro a y = 0,6 unità. Sopra ci vuole un mattoncino di spessore prima di qualcosa di più largo.
- Campi del progetto: `note`, `done`, `go`, `sound` (`jingle`, `horn`, `engine`, `foghorn`, `whistle`), `motion` (`fly`, `sail`, `hover`, altrimenti guida), `hero` (inquadratura finale), `together` (progetti che devono poter restare montati insieme), `swaps` (sostituzioni), `seen` (pezzi contati nella foto).

## Vincoli

- Due soli assi con ruote e una sola piastra verde 6x12: quasi tutti i progetti se li contendono. Dillo in `note`.
- Il sito viaggia dentro il Worker, non come asset statici: dall'ambiente cloud l'upload degli asset fallisce con 401, perché il proxy sostituisce il token temporaneo. Limite dello script: 64 MiB non compressi, anche sul piano gratuito (dal 4 settembre 2026 non c'è più un limite sul compresso). Ora è a circa 1,1 MiB. Le immagini delle card sono WebP 1600x1000 a qualità 90, circa 100 KB l'una.
- Non pubblicare foto di persone. `docs/mucchio.jpg` è il ritaglio dei soli mattoncini e non finisce sul sito.
