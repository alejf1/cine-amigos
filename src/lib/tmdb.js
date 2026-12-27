// Acceso a TMDB (The Movie Database) desde el navegador, para buscar y cargar películas.
import { nombreEnLetrasLatinas } from "../hooks/useMovieSearch";
import { normalizarNombre } from "./stats";
import { traducirGenero } from "./generos";
import { palabrasClave, puntajeTexto, variantes } from "./busqueda";

const API = "https://api.themoviedb.org/3";
export const POSTER = (path, tam = "w500") => (path ? `https://image.tmdb.org/t/p/${tam}${path}` : "");

// Títulos: letras latinas, números y signos habituales
const SOLO_LATINO = /^[\p{Script=Latin}\p{N}\p{P}\p{S}\s]+$/u;

async function tmdb(path, params = {}) {
  const apiKey = import.meta.env.VITE_TMDB_API_KEY;
  const qs = new URLSearchParams({ api_key: apiKey, ...params });
  const res = await fetch(`${API}${path}?${qs}`);
  if (!res.ok) throw new Error(`TMDB respondió ${res.status}`);
  return res.json();
}

const anioDe = (fecha) => (fecha ? Number(fecha.slice(0, 4)) || null : null);

const resultado = (r) => ({
  id: r.id,
  titulo: r.title,
  tituloOriginal: r.original_title,
  anio: anioDe(r.release_date),
  poster: POSTER(r.poster_path, "w154"),
  resumen: r.overview || "",
});

const similitud = (q, r) => Math.max(puntajeTexto(q, r.title || ""), puntajeTexto(q, r.original_title || ""));

/**
 * Búsqueda flexible en TMDB.
 * - Busca en castellano y en inglés.
 * - Si encuentra poco o nada parecido, prueba variantes recortadas (errores de tipeo al final de las palabras).
 * - Busca también personas: si escribís un director o un actor, lo ofrece para ver sus películas.
 * - Ordena por parecido con lo escrito y popularidad; si escribiste un año, suben las de ese año.
 * Devuelve { peliculas, personas }.
 */
export async function buscarPeliculas(texto) {
  const original = texto.trim();
  if (original.length < 2) return { peliculas: [], personas: [] };
  const anio = palabrasClave(original).find((c) => /^(18|19|20)\d\d$/.test(c));
  const q = (anio ? original.replace(anio, " ") : original).replace(/\s+/g, " ").trim() || original;

  const pedir = (query, language) =>
    tmdb("/search/movie", { query, language, include_adult: "false" })
      .then((d) => d.results || [])
      .catch(() => []);
  const [es, en, gente] = await Promise.all([
    pedir(q, "es-ES"),
    pedir(q, "en-US"),
    tmdb("/search/person", { query: q, language: "es-ES" })
      .then((d) => d.results || [])
      .catch(() => []),
  ]);

  const porId = new Map();
  for (const r of [...es, ...en]) if (!porId.has(r.id)) porId.set(r.id, r);
  let mejor = Math.max(0, ...[...porId.values()].map((r) => similitud(q, r)));

  // Poco o nada parecido: probar variantes y quedarse sólo con lo que se parece a lo escrito
  if (mejor < 1 && (porId.size < 3 || mejor < 0.7)) {
    const extra = (await Promise.all(variantes(q).map((v) => pedir(v, "es-ES")))).flat();
    for (const r of extra) if (!porId.has(r.id) && similitud(q, r) > 0) porId.set(r.id, r);
    mejor = Math.max(mejor, ...extra.map((r) => similitud(q, r)));
  }

  const puntaje = (r) =>
    similitud(q, r) * 2 +
    Math.log10((r.popularity || 0) + 1) * 0.4 +
    ((r.vote_count || 0) > 50 ? 0.2 : 0) +
    (anio && anioDe(r.release_date) === Number(anio) ? 1.5 : 0);
  const peliculas = [...porId.values()]
    .sort((a, b) => puntaje(b) - puntaje(a))
    .slice(0, 15)
    .map(resultado);

  const personas = gente
    .filter((p) => (p.popularity || 0) >= 1 && puntajeTexto(q, p.name) >= 0.8)
    .slice(0, 2)
    .map((p) => ({
      id: p.id,
      nombre: p.name,
      rol: p.known_for_department === "Directing" ? "Director/a" : p.known_for_department === "Acting" ? "Actúa" : "Cine",
      conocidaPor: (p.known_for || []).map((k) => k.title || k.name).filter(Boolean).slice(0, 3),
    }));

  return { peliculas, personas };
}

/** Películas de una persona (las que dirigió y en las que actuó), de la más conocida a la menos. */
export async function peliculasDePersona(personaId) {
  const cred = await tmdb(`/person/${personaId}/movie_credits`, { language: "es-ES" });
  const porId = new Map();
  for (const c of cred.crew || []) if (c.job === "Director") porId.set(c.id, { ...c, rol: "Dirigió" });
  for (const c of cred.cast || []) if (!porId.has(c.id) && !(c.character || "").match(/^(self|himself|herself|s[ií] mism[oa])/i)) porId.set(c.id, { ...c, rol: "Actuó" });
  return [...porId.values()]
    .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
    .slice(0, 40)
    .map((c) => ({ ...resultado(c), rol: c.rol }));
}

/**
 * Todos los datos para cargar una película a partir de su ID de TMDB.
 * Aplica las reglas de la app: título internacional si el original no está en
 * letras latinas, director en letras latinas y géneros en castellano.
 */
export async function armarPelicula(tmdbId) {
  const apiKey = import.meta.env.VITE_TMDB_API_KEY;
  const es = await tmdb(`/movie/${tmdbId}`, { language: "es-ES", append_to_response: "credits" });
  const original = es.original_title || es.title;
  const originalEsLatino = SOLO_LATINO.test(original);
  // En inglés: título internacional y nombre de la saga, para emparejar con las cargadas
  const necesitaIngles = !originalEsLatino || es.belongs_to_collection || !es.overview;
  const en = necesitaIngles ? await tmdb(`/movie/${tmdbId}`, { language: "en-US" }).catch(() => null) : null;

  const tituloIntl = en?.title && SOLO_LATINO.test(en.title) ? en.title : es.title;
  const persona = es.credits?.crew?.find((p) => p.job === "Director");
  const director = persona ? await nombreEnLetrasLatinas(persona, apiKey) : "Desconocido";
  const generos = [...new Set((es.genres || []).map((g) => traducirGenero(g.name)).filter(Boolean))];
  const col = en?.belongs_to_collection || es.belongs_to_collection;

  const hoy = new Date().toISOString().slice(0, 10);
  return {
    tmdbId,
    estreno: es.release_date || "",
    estrenada: !!es.release_date && es.release_date <= hoy,
    paises: paisesDeDetalle(es),
    titulo: originalEsLatino ? original : tituloIntl,
    titulo_original: originalEsLatino ? null : original,
    anio: anioDe(es.release_date),
    poster: POSTER(es.poster_path),
    sinopsis: es.overview || en?.overview || "Sin sinopsis disponible.",
    duracion: es.runtime || 0,
    director,
    genero: generos.join(", ") || "Desconocido",
    generos,
    coleccion: col ? { id: col.id, nombre: col.name } : null,
  };
}

/** Partes de una saga (colección de TMDB), en orden de estreno. */
export async function partesDeSaga(coleccionId) {
  const d = await tmdb(`/collection/${coleccionId}`, { language: "es-ES" });
  return (d.parts || [])
    .filter((p) => p.release_date) // las que todavía no tienen fecha de estreno quedan afuera
    .sort((a, b) => a.release_date.localeCompare(b.release_date))
    .map((p) => ({
      id: p.id,
      titulo: p.title,
      tituloOriginal: p.original_title,
      anio: anioDe(p.release_date),
      poster: POSTER(p.poster_path, "w154"),
    }));
}

/** Todo lo que dirigió alguien según TMDB (incluye proyectos sin fecha). */
async function creditosDeDirector(nombre) {
  const busq = await tmdb("/search/person", { query: nombre });
  const clave = normalizarNombre(nombre);
  const candidatos = busq.results || [];
  const persona =
    candidatos.find((p) => p.known_for_department === "Directing" && normalizarNombre(p.name) === clave) ||
    candidatos.find((p) => p.known_for_department === "Directing") ||
    candidatos[0];
  if (!persona) return [];
  const cred = await tmdb(`/person/${persona.id}/movie_credits`, { language: "es-ES" });
  const vistos = new Set();
  return (cred.crew || [])
    .filter((c) => c.job === "Director" && !vistos.has(c.id) && vistos.add(c.id))
    .map((c) => ({
      id: c.id,
      titulo: c.title,
      tituloOriginal: c.original_title,
      fecha: c.release_date || "",
      anio: anioDe(c.release_date),
      poster: POSTER(c.poster_path, "w154"),
    }));
}

/** Películas ya estrenadas de un director, de la más nueva a la más vieja. */
export async function peliculasDelDirector(nombre) {
  const hoy = new Date().toISOString().slice(0, 10);
  return (await creditosDeDirector(nombre))
    .filter((c) => c.fecha && c.fecha <= hoy)
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
}

const CACHE_ESTRENOS = "estrenos-v1";
const UN_DIA = 24 * 60 * 60 * 1000;

/**
 * Próximos estrenos de una lista de directores: las que todavía no salieron
 * (primero las que tienen fecha, de la más cercana a la más lejana; después las
 * anunciadas sin fecha). Se guarda un día en el navegador para no repetir consultas.
 */
export async function proximosEstrenos(directores) {
  const nombres = directores.map((d) => d.nombre);
  const firma = nombres.map(normalizarNombre).sort().join("|");
  try {
    const guardado = JSON.parse(localStorage.getItem(CACHE_ESTRENOS) || "null");
    if (guardado && guardado.firma === firma && Date.now() - guardado.cuando < UN_DIA) return guardado.lista;
  } catch {
    /* sin caché */
  }
  const hoy = new Date().toISOString().slice(0, 10);
  const porDirector = await Promise.all(
    nombres.map((nombre) =>
      creditosDeDirector(nombre)
        .then((cs) => cs.filter((c) => !c.fecha || c.fecha > hoy).map((c) => ({ ...c, director: nombre })))
        .catch(() => []),
    ),
  );
  const vistos = new Set();
  const lista = porDirector
    .flat()
    .filter((c) => !vistos.has(c.id) && vistos.add(c.id))
    .sort((a, b) => (a.fecha && b.fecha ? a.fecha.localeCompare(b.fecha) : a.fecha ? -1 : b.fecha ? 1 : 0));
  try {
    localStorage.setItem(CACHE_ESTRENOS, JSON.stringify({ firma, cuando: Date.now(), lista }));
  } catch {
    /* sin caché */
  }
  return lista;
}

/**
 * ¿Ya está cargada? Compara títulos (principal y original, sin tildes ni
 * mayúsculas) y, si los dos tienen año, que coincida (±1 por diferencias de estreno).
 */
export function buscarCargada(movies, { titulo, tituloOriginal, anio }) {
  const claves = [titulo, tituloOriginal].filter(Boolean).map(normalizarNombre).filter(Boolean);
  if (!claves.length) return null;
  return (
    movies.find((m) => {
      const mismas = [m.titulo, m.titulo_original].filter(Boolean).map(normalizarNombre);
      if (!claves.some((c) => mismas.includes(c))) return false;
      return !anio || !m.anio || Math.abs(m.anio - anio) <= 1;
    }) || null
  );
}

const trailers = new Map();
/**
 * Clave de YouTube del tráiler de una película (primero en castellano, si no en inglés).
 * Devuelve null si TMDB no tiene ninguno.
 */
export function trailerDe(tmdbId) {
  if (!tmdbId) return Promise.resolve(null);
  if (!trailers.has(tmdbId)) {
    const elegir = (lista) => {
      const yt = (lista || []).filter((v) => v.site === "YouTube" && v.key);
      const orden = (v) => (v.type === "Trailer" ? 0 : v.type === "Teaser" ? 1 : 2) + (v.official ? 0 : 0.5);
      return yt.sort((a, b) => orden(a) - orden(b))[0]?.key || null;
    };
    const p = (async () => {
      const es = await tmdb(`/movie/${tmdbId}/videos`, { language: "es-ES" }).catch(() => ({}));
      const clave = elegir(es.results);
      if (clave) return clave;
      const en = await tmdb(`/movie/${tmdbId}/videos`, { language: "en-US" }).catch(() => ({}));
      return elegir(en.results);
    })();
    trailers.set(tmdbId, p);
  }
  return trailers.get(tmdbId);
}

/**
 * Busca en TMDB una película por título exacto (como lo guarda Letterboxd) y año.
 * Sólo acepta un resultado con el mismo título (en cualquier idioma) y el año a ±1.
 * Devuelve { id, titulo, tituloOriginal, anio } o null.
 */
export async function identificarPorTitulo(nombre, anio) {
  const clave = normalizarNombre(nombre);
  const probar = async (params) => {
    const d = await tmdb("/search/movie", { query: nombre, include_adult: "false", ...params }).catch(() => ({ results: [] }));
    return (d.results || []).find((r) => {
      const a = anioDe(r.release_date);
      const mismoAnio = !anio || !a || Math.abs(a - anio) <= 1;
      return mismoAnio && (normalizarNombre(r.title) === clave || normalizarNombre(r.original_title) === clave);
    });
  };
  const r = (await probar({ language: "en-US", ...(anio ? { year: String(anio) } : {}) })) || (await probar({ language: "es-ES" }));
  return r ? { id: r.id, titulo: r.title, tituloOriginal: r.original_title, anio: anioDe(r.release_date) } : null;
}

/** Países de origen de una película según el detalle de TMDB (códigos de 2 letras). */
export function paisesDeDetalle(d) {
  const origen = Array.isArray(d?.origin_country) ? d.origin_country : [];
  const lista = origen.length ? origen : (d?.production_countries || []).map((c) => c.iso_3166_1);
  return [...new Set(lista.filter((c) => /^[A-Z]{2}$/.test(c)))];
}

/** Países de una película ya identificada en TMDB. */
export async function paisesDe(tmdbId) {
  const d = await tmdb(`/movie/${tmdbId}`, { language: "en-US" });
  return paisesDeDetalle(d);
}
