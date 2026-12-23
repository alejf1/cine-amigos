// Importar lo visto, las puntuaciones y la watchlist desde la exportación de Letterboxd.
import { unzipSync, strFromU8 } from "fflate";
import { normalizar } from "./busqueda";

/** CSV estándar (comillas dobles, comas y saltos de línea dentro de comillas). */
export function leerCSV(texto) {
  const filas = [];
  let fila = [];
  let campo = "";
  let comillas = false;
  const t = texto.replace(/^\uFEFF/, "");
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (comillas) {
      if (c === '"' && t[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') comillas = false;
      else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === ",") {
      fila.push(campo);
      campo = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      fila.push(campo);
      filas.push(fila);
      fila = [];
      campo = "";
    } else campo += c;
  }
  if (campo || fila.length) {
    fila.push(campo);
    filas.push(fila);
  }
  const [encabezado, ...resto] = filas.filter((f) => f.some((x) => x.trim()));
  if (!encabezado) return [];
  return resto.map((f) => Object.fromEntries(encabezado.map((h, i) => [h.trim(), (f[i] || "").trim()])));
}

const NOMBRES = ["ratings.csv", "watched.csv", "watchlist.csv", "diary.csv"];

/** Lee el .zip de Letterboxd (o los .csv sueltos) y devuelve { ratings, watched, watchlist, diary } como filas. */
export async function leerArchivos(archivos) {
  const textos = {};
  for (const f of archivos) {
    const nombre = f.name.toLowerCase();
    if (nombre.endsWith(".zip")) {
      const zip = unzipSync(new Uint8Array(await f.arrayBuffer()));
      for (const [ruta, datos] of Object.entries(zip)) {
        // Sólo los archivos de la raíz (no las listas, los "me gusta" ni lo borrado)
        if (ruta.includes("/")) continue;
        const base = ruta.toLowerCase();
        if (NOMBRES.includes(base)) textos[base] = strFromU8(datos);
      }
    } else if (NOMBRES.includes(nombre)) {
      textos[nombre] = await f.text();
    }
  }
  const leer = (n) => (textos[n] ? leerCSV(textos[n]) : []);
  return { ratings: leer("ratings.csv"), watched: leer("watched.csv"), watchlist: leer("watchlist.csv"), diary: leer("diary.csv") };
}

/** Estrellas de Letterboxd (0,5 a 5) → estrellas de la app (1 a 5): las medias se redondean para arriba. */
export const convertirPuntaje = (r) => {
  const n = parseFloat(r);
  return Number.isFinite(n) && n > 0 ? Math.min(5, Math.max(1, Math.round(n))) : null;
};

/**
 * Junta todo en una entrada por película:
 * { clave, nombre, anio, vista, fecha (de visto), rating (app, 1-5), ratingOriginal, fechaRating, watchlist }
 */
export function juntar({ ratings, watched, watchlist, diary }) {
  const mapa = new Map();
  const entrada = (f) => {
    const nombre = f.Name;
    if (!nombre) return null;
    const anio = parseInt(f.Year) || null;
    const clave = `${normalizar(nombre)}|${anio || ""}`;
    if (!mapa.has(clave)) mapa.set(clave, { clave, nombre, anio, vista: false, fecha: null, rating: null, ratingOriginal: null, fechaRating: null, watchlist: false });
    return mapa.get(clave);
  };
  const masVieja = (a, b) => (!a ? b : !b ? a : a < b ? a : b);
  for (const f of watched) {
    const e = entrada(f);
    if (e) {
      e.vista = true;
      e.fecha = masVieja(e.fecha, f.Date || null);
    }
  }
  for (const f of diary) {
    const e = entrada(f);
    if (!e) continue;
    e.vista = true;
    e.fecha = masVieja(e.fecha, f["Watched Date"] || f.Date || null);
    if (f.Rating && !e.rating) {
      e.rating = convertirPuntaje(f.Rating);
      e.ratingOriginal = f.Rating;
    }
  }
  for (const f of ratings) {
    const e = entrada(f);
    if (!e) continue;
    e.vista = true; // si la puntuó, la vio
    e.rating = convertirPuntaje(f.Rating) ?? e.rating;
    e.ratingOriginal = f.Rating || e.ratingOriginal;
    e.fechaRating = f.Date || null;
    e.fecha = masVieja(e.fecha, f.Date || null);
  }
  for (const f of watchlist) {
    const e = entrada(f);
    if (e && !e.vista) e.watchlist = true;
  }
  return [...mapa.values()];
}

/** Fecha de Letterboxd ("2024-05-31") → ISO al mediodía (o hace dos días si no hay, para no generar avisos). */
export function fechaISO(fecha) {
  if (fecha && /^\d{4}-\d{2}-\d{2}$/.test(fecha)) return `${fecha}T12:00:00Z`;
  return new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
}
