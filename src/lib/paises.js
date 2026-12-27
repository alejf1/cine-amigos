// Países de las películas para el "Mapa cinéfilo".
import { supabase } from "../supabaseClient";
import { paisesDe } from "./tmdb";
import { identificar } from "./plataformas";

const nombres = typeof Intl !== "undefined" && Intl.DisplayNames ? new Intl.DisplayNames(["es"], { type: "region" }) : null;

/** "KR" → "Corea del Sur" */
export function nombrePais(codigo) {
  try {
    return nombres?.of(codigo) || codigo;
  } catch {
    return codigo;
  }
}

/** "KR" → 🇰🇷 */
export function bandera(codigo) {
  if (!/^[A-Z]{2}$/.test(codigo || "")) return "";
  return String.fromCodePoint(...[...codigo].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

/** Cuenta películas por país: { "US": [movie, …], … } */
export function porPais(movies) {
  const m = {};
  for (const p of movies) for (const c of p.paises || []) (m[c] ||= []).push(p);
  return m;
}

let corriendo = false;

/**
 * Averigua en TMDB los países de las películas que todavía no los tienen y los guarda
 * para todo el grupo. Se hace una sola vez por película.
 */
export async function completarPaises(movies, { onPelicula, onProgreso } = {}) {
  if (corriendo) return;
  const pendientes = movies.filter((m) => m.paises == null);
  if (!pendientes.length) return;
  corriendo = true;
  let hechas = 0;
  onProgreso?.({ hechas, total: pendientes.length });
  const cola = [...pendientes];
  const trabajador = async () => {
    while (cola.length) {
      const m = cola.shift();
      try {
        let tmdbId = m.tmdb_id;
        if (!tmdbId) tmdbId = await identificar(m);
        const paises = tmdbId ? await paisesDe(tmdbId) : [];
        const cambios = { paises, ...(tmdbId && !m.tmdb_id ? { tmdb_id: tmdbId } : {}) };
        const { error } = await supabase.from("peliculas").update(cambios).eq("id", m.id);
        if (!error) onPelicula?.(m.id, cambios);
      } catch {
        /* sin conexión o TMDB no respondió: queda para la próxima */
      }
      onProgreso?.({ hechas: ++hechas, total: pendientes.length });
    }
  };
  try {
    await Promise.all(Array.from({ length: 4 }, trabajador));
  } finally {
    corriendo = false;
    onProgreso?.(null);
  }
}
