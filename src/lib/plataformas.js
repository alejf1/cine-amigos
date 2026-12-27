// "Dónde verla": plataformas de Argentina donde está cada película.
// Los datos son de JustWatch a través de TMDB. JustWatch lista para Argentina
// decenas de servicios de nicho o que casi nadie usa acá (y "canales" de Amazon
// y Apple), así que sólo se muestran los de esta lista, unificando variantes
// ("Netflix basic with Ads" → Netflix).
import { normalizar, puntajeTexto } from "./busqueda";

const API = "https://api.themoviedb.org/3";
const LOGO = "https://image.tmdb.org/t/p/w92";
const REGION = "AR";

const q = (t) => encodeURIComponent(t);

/** Plataformas que se usan en Argentina. `busca` arma un link a la búsqueda de la película en ese servicio. */
export const PLATAFORMAS = [
  { id: "netflix", nombre: "Netflix", patron: /^netflix\b/, busca: (t) => `https://www.netflix.com/search?q=${q(t)}` },
  { id: "prime", nombre: "Prime Video", patron: /^amazon (prime )?video\b/, busca: (t) => `https://www.primevideo.com/search/ref=atv_nb_sug?phrase=${q(t)}` },
  { id: "disney", nombre: "Disney+", patron: /^disney\b/, busca: () => "https://www.disneyplus.com/es-419/search" },
  { id: "hbo", nombre: "HBO Max", patron: /^hbo\b|^max$/, busca: () => "https://play.hbomax.com/search" },
  { id: "paramount", nombre: "Paramount+", patron: /^paramount\b/, busca: () => "https://www.paramountplus.com/ar/" },
  { id: "apple", nombre: "Apple TV", patron: /^apple tv\b/, busca: (t) => `https://tv.apple.com/ar/search?term=${q(t)}` },
  { id: "mubi", nombre: "MUBI", patron: /^mubi$/, busca: (t) => `https://mubi.com/es/ar/search/films?query=${q(t)}` },
  { id: "crunchyroll", nombre: "Crunchyroll", patron: /^crunchyroll\b/, busca: (t) => `https://www.crunchyroll.com/es/search?q=${q(t)}` },
  { id: "vix", nombre: "ViX", patron: /^vix\b/, busca: () => "https://vix.com/es-es/buscar" },
  { id: "flow", nombre: "Flow", patron: /^flow\b|personal flow|cablevision flow/, busca: () => "https://web.flow.com.ar/" },
  { id: "dgo", nombre: "DGO", patron: /^(directv go|dgo)\b/, busca: () => "https://www.directvgo.com/ar/" },
  { id: "telecentro", nombre: "Telecentro Play", patron: /^telecentro/, busca: () => "https://www.telecentro.com.ar/" },
  { id: "movistar", nombre: "Movistar TV", patron: /^movistar\b/, busca: () => "https://www.movistar.com.ar/" },
  { id: "claro", nombre: "Claro video", patron: /^claro ?video\b/, busca: () => "https://www.clarovideo.com/argentina/" },
  { id: "qubit", nombre: "Qubit.tv", patron: /^qubit/, busca: () => "https://www.qubit.tv/" },
  { id: "cinear", nombre: "Cine.Ar Play", patron: /^cine ?ar\b|^cine$/, busca: () => "https://play.cine.ar/" },
  { id: "pluto", nombre: "Pluto TV", patron: /^pluto tv\b/, busca: () => "https://pluto.tv/latam/search" },
  { id: "mercadoplay", nombre: "Mercado Play", patron: /^mercado play\b/, busca: () => "https://play.mercadolibre.com.ar/" },
  { id: "youtube", nombre: "YouTube", patron: /^youtube\b/, busca: (t) => `https://www.youtube.com/results?search_query=${q(t)}` },
  { id: "googleplay", nombre: "Google Play", patron: /^google play\b/, busca: (t) => `https://play.google.com/store/search?q=${q(t)}&c=movies` },
];

/** Las que se pueden elegir como "mis plataformas" (las de suscripción). */
export const DE_SUSCRIPCION = ["netflix", "prime", "disney", "hbo", "paramount", "apple", "mubi", "crunchyroll", "vix", "flow", "dgo", "telecentro", "movistar", "claro", "qubit"];
export const nombrePlataforma = (id) => PLATAFORMAS.find((p) => p.id === id)?.nombre || id;

/** Plataforma de la lista para un nombre de TMDB, o null si no se usa en Argentina. */
export function plataformaDe(nombreTmdb) {
  const n = normalizar(nombreTmdb);
  if (/\bchannel\b|\bcanal\b/.test(n)) return null; // "canales" dentro de Amazon o Apple
  return PLATAFORMAS.find((p) => p.patron.test(n)) || null;
}

function filtrar(listas, titulo) {
  const vistos = new Map();
  for (const lista of listas)
    for (const x of lista || []) {
      const p = plataformaDe(x.provider_name);
      if (!p || vistos.has(p.id)) continue;
      vistos.set(p.id, {
        id: p.id,
        nombre: p.nombre,
        logo: x.logo_path ? `${LOGO}${x.logo_path}` : null,
        link: p.busca(titulo),
        prioridad: x.display_priority ?? 99,
      });
    }
  return [...vistos.values()].sort((a, b) => a.prioridad - b.prioridad);
}

async function tmdb(path, params = {}) {
  const qs = new URLSearchParams({ api_key: import.meta.env.VITE_TMDB_API_KEY, ...params });
  const res = await fetch(`${API}${path}?${qs}`);
  if (!res.ok) throw new Error(`TMDB respondió ${res.status}`);
  return res.json();
}

/**
 * Identifica en TMDB una película cargada antes de que se guardara su ID.
 * Sólo acepta un resultado con el mismo título (principal u original) y el año a ±1,
 * para no mostrar plataformas de otra película con nombre parecido.
 */
export async function identificar(movie) {
  const titulos = [movie.titulo_original, movie.titulo].filter(Boolean);
  for (const t of titulos) {
    const params = { query: t, language: "es-ES" };
    const d = await tmdb("/search/movie", movie.anio ? { ...params, year: String(movie.anio) } : params);
    const ok = (d.results || []).find((r) => {
      const anio = Number((r.release_date || "").slice(0, 4));
      const mismoAnio = !movie.anio || !anio || Math.abs(anio - movie.anio) <= 1;
      const mismo = titulos.some(
        (x) => normalizar(x) === normalizar(r.title) || normalizar(x) === normalizar(r.original_title),
      );
      const parecido = titulos.some((x) => puntajeTexto(x, r.title) >= 1.5 || puntajeTexto(x, r.original_title) >= 1.5);
      return mismoAnio && (mismo || parecido);
    });
    if (ok) return ok.id;
  }
  return null;
}

const cache = new Map();
const CLAVE = "donde-ver-v1";
const DOCE_HORAS = 12 * 60 * 60 * 1000;

function leerGuardado(tmdbId) {
  try {
    const todo = JSON.parse(localStorage.getItem(CLAVE) || "{}");
    const x = todo[tmdbId];
    return x && Date.now() - x.cuando < DOCE_HORAS ? x.datos : null;
  } catch {
    return null;
  }
}

function guardar(tmdbId, datos) {
  try {
    const todo = JSON.parse(localStorage.getItem(CLAVE) || "{}");
    todo[tmdbId] = { cuando: Date.now(), datos };
    // No acumular para siempre: quedan las 150 más recientes
    const claves = Object.keys(todo).sort((a, b) => todo[b].cuando - todo[a].cuando);
    for (const k of claves.slice(150)) delete todo[k];
    localStorage.setItem(CLAVE, JSON.stringify(todo));
  } catch {
    /* sin caché */
  }
}

/**
 * Dónde ver una película en Argentina.
 * Devuelve { tmdbId, suscripcion, gratis, alquiler, link } o { tmdbId: null } si no se pudo identificar.
 * onTmdbId(id) se llama cuando hubo que identificarla, para guardar el ID.
 */
export function dondeVer(movie, onTmdbId) {
  const clave = `${movie.id}|${movie.tmdb_id || ""}|${movie.titulo}|${movie.anio || ""}`;
  if (!cache.has(clave)) {
    const promesa = (async () => {
      let tmdbId = movie.tmdb_id;
      if (!tmdbId) {
        tmdbId = await identificar(movie);
        if (!tmdbId) return { tmdbId: null };
        onTmdbId?.(tmdbId);
      }
      const guardado = leerGuardado(tmdbId);
      if (guardado) return guardado;
      const d = await tmdb(`/movie/${tmdbId}/watch/providers`);
      const ar = d.results?.[REGION] || {};
      const titulo = movie.titulo_original || movie.titulo;
      const suscripcion = filtrar([ar.flatrate], titulo);
      const gratis = filtrar([ar.free, ar.ads], titulo).filter((p) => !suscripcion.some((s) => s.id === p.id));
      const yaEsta = new Set([...suscripcion, ...gratis].map((p) => p.id));
      const alquiler = filtrar([ar.rent, ar.buy], titulo).filter((p) => !yaEsta.has(p.id));
      const datos = {
        tmdbId,
        suscripcion,
        gratis,
        alquiler,
        link: ar.link || `https://www.themoviedb.org/movie/${tmdbId}/watch?locale=${REGION}`,
      };
      guardar(tmdbId, datos);
      return datos;
    })();
    promesa.catch(() => cache.delete(clave));
    cache.set(clave, promesa);
  }
  return cache.get(clave);
}

/**
 * ¿Cumple el filtro de plataforma?
 * criterio: "" (cualquiera), "mias" (las que tengo, o gratis), "gratis", o el id de una plataforma.
 */
export function cumplePlataforma(fila, criterio, mias = []) {
  if (!criterio) return true;
  if (!fila || !fila.identificada) return false;
  if (criterio === "gratis") return fila.gratis.length > 0;
  if (criterio === "mias") return fila.gratis.length > 0 || fila.incluida.some((p) => mias.includes(p));
  return fila.incluida.includes(criterio) || fila.gratis.includes(criterio);
}
