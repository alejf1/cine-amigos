// Disponibilidad en plataformas de streaming (Netflix, Max, Prime Video...).
// Los datos los provee JustWatch a través de la API de TMDB.

const API = "https://api.themoviedb.org/3";
export const REGION = "AR"; // Argentina
export const LOGO_BASE = "https://image.tmdb.org/t/p/w92";

// Una consulta por película y por sesión: si se abre la ficha otra vez,
// se reutiliza el resultado.
const cache = new Map();

async function tmdb(path, params = {}) {
  const apiKey = import.meta.env.VITE_TMDB_API_KEY;
  if (!apiKey) throw new Error("Falta VITE_TMDB_API_KEY");
  const qs = new URLSearchParams({ api_key: apiKey, ...params });
  const res = await fetch(`${API}${path}?${qs}`);
  if (!res.ok) throw new Error(`TMDB respondió ${res.status}`);
  return res.json();
}

// Busca el ID de TMDB por título y año (las películas cargadas antes de
// guardar el ID no lo tienen). Si con el año no aparece, prueba sin año.
async function buscarTmdbId(titulo, anio) {
  if (anio) {
    const conAnio = await tmdb("/search/movie", {
      query: titulo,
      primary_release_year: String(anio),
    });
    if (conAnio.results?.length) return conAnio.results[0].id;
  }
  const sinAnio = await tmdb("/search/movie", { query: titulo });
  return sinAnio.results?.[0]?.id ?? null;
}

// Evita mostrar la misma plataforma dos veces (por ejemplo, en alquiler y compra)
function unicos(...listas) {
  const vistos = new Set();
  const salida = [];
  for (const lista of listas) {
    for (const p of lista || []) {
      if (!vistos.has(p.provider_id)) {
        vistos.add(p.provider_id);
        salida.push(p);
      }
    }
  }
  return salida.sort((a, b) => (a.display_priority ?? 99) - (b.display_priority ?? 99));
}

/**
 * Devuelve { tmdbId, link, suscripcion, gratis, alquilerCompra }
 * o null si la película no se encontró en TMDB.
 * onTmdbIdFound(id) se llama cuando hubo que buscar el ID, para guardarlo.
 */
export function getWatchProviders(movie, onTmdbIdFound) {
  const key = `${movie.id}|${movie.titulo}|${movie.anio ?? ""}`;
  if (!cache.has(key)) {
    const promesa = (async () => {
      let tmdbId = movie.tmdb_id;
      if (!tmdbId) {
        tmdbId = await buscarTmdbId(movie.titulo, movie.anio);
        if (!tmdbId) return null;
        onTmdbIdFound?.(tmdbId);
      }
      const data = await tmdb(`/movie/${tmdbId}/watch/providers`);
      const region = data.results?.[REGION] || {};
      return {
        tmdbId,
        link: region.link || `https://www.themoviedb.org/movie/${tmdbId}/watch?locale=${REGION}`,
        suscripcion: unicos(region.flatrate),
        gratis: unicos(region.free, region.ads),
        alquilerCompra: unicos(region.rent, region.buy),
      };
    })();
    // Si falla (sin conexión, por ejemplo), no dejar el error guardado
    promesa.catch(() => cache.delete(key));
    cache.set(key, promesa);
  }
  return cache.get(key);
}
