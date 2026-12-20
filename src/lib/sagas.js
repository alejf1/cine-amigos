// Sagas: películas de una misma colección, con el avance de cada uno.
import { vio, quiereVer, normalizarNombre } from "./stats";
import { puntajeTexto } from "./busqueda";

/** "Dune Collection" → "Dune"; "Harry Potter - Colección" → "Harry Potter" */
export function nombreSaga(nombre) {
  return (nombre || "").replace(/\s*[-–]?\s*(collection|colecci[oó]n)\s*$/i, "").trim() || nombre;
}

export function partesCargadas(sagaId, movies) {
  return movies
    .filter((m) => m.saga_id === sagaId)
    .sort((a, b) => (a.saga_orden ?? 999) - (b.saga_orden ?? 999) || (a.anio || 0) - (b.anio || 0));
}

/**
 * Resumen de cada saga con 2 o más películas cargadas:
 * { saga, nombre, partes, vistas (mías), siguiente (la primera que no vi), completaron: [usuarios], estado }
 * estado: "en-curso" | "sin-empezar" | "completa"
 */
export function resumenSagas(sagas, movies, userId, users = []) {
  return sagas
    .map((saga) => {
      const partes = partesCargadas(saga.id, movies);
      const vistas = partes.filter((m) => vio(m, userId)).length;
      const estado = vistas === 0 ? "sin-empezar" : vistas === partes.length ? "completa" : "en-curso";
      return {
        saga,
        nombre: nombreSaga(saga.nombre),
        partes,
        vistas,
        siguiente: partes.find((m) => !vio(m, userId)) || null,
        quiero: partes.filter((m) => quiereVer(m, userId) && !vio(m, userId)).length,
        completaron: users.filter((u) => partes.length && partes.every((m) => vio(m, u.id))),
        estado,
      };
    })
    .filter((x) => x.partes.length >= 2);
}

const ORDEN_ESTADO = { "en-curso": 0, "sin-empezar": 1, completa: 2 };

/** Primero las que tengo empezadas, después las que no empecé y al final las completas. */
export function ordenarSagas(lista) {
  return [...lista].sort(
    (a, b) =>
      ORDEN_ESTADO[a.estado] - ORDEN_ESTADO[b.estado] ||
      b.vistas / b.partes.length - a.vistas / a.partes.length ||
      b.partes.length - a.partes.length ||
      a.nombre.localeCompare(b.nombre),
  );
}

/** Filtra por la búsqueda: nombre de la saga, títulos o director de sus partes. */
export function buscarSagas(lista, busqueda) {
  if (!busqueda) return lista;
  return lista.filter(
    (x) =>
      puntajeTexto(busqueda, x.nombre) > 0 ||
      x.partes.some(
        (m) =>
          puntajeTexto(busqueda, `${m.titulo} ${m.titulo_original || ""}`) > 0 ||
          normalizarNombre(m.director).includes(normalizarNombre(busqueda)),
      ),
  );
}
