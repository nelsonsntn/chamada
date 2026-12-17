// CONTRATO DO MÓDULO: service worker da Chamada no celular: guarda o app para abrir sem internet.
// - só guarda os arquivos do próprio app (mesma origem, GET); nunca as conversas com o computador (outra origem, chave no cabeçalho)
// - versão do cache: mude VERSAO quando mudar o app
const VERSAO = 'chamada-20261217-163752';
const ARQUIVOS = ['./', 'index.html', 'estilo.css', 'icone.svg', 'icone-180.png', 'icone-192.png', 'icone-512.png', 'manifest.webmanifest', 'js/app.js', 'js/chamada.js', 'js/guardado.js', 'js/envio.js'];

self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSAO).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return;
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok) { const copia = r.clone(); caches.open(VERSAO).then((c) => c.put(e.request, copia)); }
    return r;
  }).catch(() => caches.match(e.request)));
});
