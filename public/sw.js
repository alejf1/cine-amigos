// Service worker de Los pibes cinéfilos: hace que la app abra al instante
// y funcione con mala señal. Estrategias:
//  - La página (index.html): red primero; si tarda más de 3 s o no hay red, la guardada.
//    Así siempre se toma la última versión publicada cuando hay conexión.
//  - Archivos de la app (/assets/*, con nombre único por versión): guardados primero.
//  - Pósters de TMDB: quedan en el caché normal del navegador (son de otro dominio
//    y guardarlos acá ocupa mucho espacio de almacenamiento).
//  - Datos de Supabase (sólo lecturas): red primero; sin red, los últimos guardados.
//  - Todo lo que modifica datos (votar, comentar...) va siempre directo a la red.

const VERSION = "v1";
const CACHE_APP = `app-${VERSION}`;
const CACHE_DATOS = "datos-v1";

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_APP).then((c) => c.addAll(["/", "/manifest.webmanifest", "/icon-192.png", "/claqueta.svg"])),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const vigentes = [CACHE_APP, CACHE_DATOS];
      for (const k of await caches.keys()) if (!vigentes.includes(k)) await caches.delete(k);
      await self.clients.claim();
    })(),
  );
});

function conTiempo(promesa, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("tiempo")), ms);
    promesa.then(
      (r) => (clearTimeout(t), resolve(r)),
      (e) => (clearTimeout(t), reject(e)),
    );
  });
}

async function redPrimero(request, cacheName, clave, ms) {
  const cache = await caches.open(cacheName);
  const red = fetch(request).then((resp) => {
    if (resp.ok) cache.put(clave, resp.clone());
    return resp;
  });
  try {
    return await conTiempo(red, ms);
  } catch {
    const guardada = await cache.match(clave);
    if (guardada) return guardada;
    return red; // no hay copia: esperar a la red de todas formas
  }
}

async function guardadoPrimero(request, cacheName) {
  const cache = await caches.open(cacheName);
  const guardada = await cache.match(request);
  if (guardada) return guardada;
  const resp = await fetch(request);
  if (resp.ok) await cache.put(request, resp.clone());
  return resp;
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (req.mode === "navigate" && url.origin === self.location.origin) {
    event.respondWith(redPrimero(req, CACHE_APP, "/", 3000));
  } else if (url.origin === self.location.origin && url.pathname.startsWith("/assets/")) {
    event.respondWith(guardadoPrimero(req, CACHE_APP));
  } else if (url.hostname.endsWith(".supabase.co") && url.pathname.startsWith("/rest/v1/")) {
    event.respondWith(redPrimero(req, CACHE_DATOS, req.url, 6000));
  }
});
