# lego.margio.uk

Raccolta di progetti LEGO con istruzioni 3D passo passo. Un Worker Cloudflare (`lego-margio`) serve tutto.

- `npm test`: controlla che ogni progetto sia costruibile (niente urti, ogni pezzo agganciato, pezzi sufficienti).
- `npm run build`: genera `dist/` e il Worker in `worker/`.
- `npm run deploy`: test, build e pubblicazione.

Nuovo progetto: crea `src/projects/<slug>.js` (copia il camioncino), aggiungilo a `src/projects/index.js`, metti l'immagine in `src/img/<slug>.webp`.
