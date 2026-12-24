import files from './files.js';

const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp', woff2: 'font/woff2' };
const BASE = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
};

export default {
  fetch(req) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response(null, { status: 405, headers: { ...BASE, Allow: 'GET, HEAD' } });
    const url = new URL(req.url);
    let path = url.pathname, status = 200;
    if (!path.endsWith('/') && Object.hasOwn(files, path + '/index.html')) return new Response(null, { status: 301, headers: { ...BASE, Location: path + '/' + url.search } });
    if (path.endsWith('/')) path += 'index.html';
    if (!Object.hasOwn(files, path)) { path = '/404.html'; status = 404; }
    const [body, etag] = files[path], ext = path.split('.').pop();
    // js e css hanno l'hash nell'indirizzo, il font non cambia: si tengono per sempre
    const cache = status === 404 ? 'no-store' : ext === 'woff2' || path.startsWith('/js/') || (url.search && (ext === 'js' || ext === 'css')) ? 'public, max-age=31536000, immutable' : 'public, max-age=0, must-revalidate';
    const headers = { ...BASE, 'Content-Type': TYPES[ext], 'Cache-Control': cache, ETag: etag };
    if (status === 200 && (req.headers.get('If-None-Match') || '').replace(/^W\//, '') === etag) return new Response(null, { status: 304, headers });
    return new Response(req.method === 'HEAD' ? null : body, { status, headers });
  },
};
