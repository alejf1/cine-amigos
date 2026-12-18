// Acceso a TMDB (The Movie Database) desde el navegador, para buscar y cargar películas.
import { nombreEnLetrasLatinas } from "../hooks/useMovieSearch";
import { normalizarNombre } from "./stats";
import { traducirGenero } from "./generos";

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

/** Búsqueda: resultados en castellano y en inglés, sin repetidos. */
export async function buscarPeliculas(texto) {
  const q = texto.trim();
  if (q.length < 2) return [];
  const [es, en] = await Promise.all([
    tmdb("/search/movie", { query: q, language: "es-ES", include_adult: "false" }).catch(() => ({ results: [] })),
    tmdb("/search/movie", { query: q, language: "en-US", include_adult: "false" }).catch(() => ({ results: [] })),
  ]);
  const vistos = new Set();
  return [...(es.results || []), ...(en.results || [])]
    .filter((r) => !vistos.has(r.id) && vistos.add(r.id))
    .slice(0, 12)
    .map((r) => ({
      id: r.id,
      titulo: r.title,
      tituloOriginal: r.original_title,
      anio: anioDe(r.release_date),
      poster: POSTER(r.poster_path, "w154"),
    }));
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
