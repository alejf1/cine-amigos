import { useRef } from "react";

/**
 * Devuelve las películas filtradas y ordenadas, pero con el orden "congelado"
 * mientras no cambie `resetKey` (filtro + búsqueda).
 *
 * - Al marcar una película como vista o calificarla, no cambia de lugar.
 * - Si deja de cumplir el filtro (por ejemplo, en "No vistas" al marcarla
 *   como vista), sigue visible hasta que se cambie de filtro.
 * - Las películas que empiezan a cumplir el filtro se suman al principio
 *   (una recién agregada) o al final si `nuevasAlFinal` es true (en el
 *   ranking, una que llega a 2 votos, para no darle un puesto que no le toca).
 * - Las películas borradas desaparecen.
 */
export function useStableOrder(items, matches, compare, resetKey, nuevasAlFinal = false) {
  const ref = useRef({ key: null, order: [] });

  if (ref.current.key !== resetKey) {
    ref.current = {
      key: resetKey,
      order: items.filter(matches).sort(compare).map((m) => m.id),
    };
  }

  const known = new Set(ref.current.order);
  const nuevas = items.filter((m) => !known.has(m.id) && matches(m)).sort(compare);
  if (nuevas.length > 0) {
    const ids = nuevas.map((m) => m.id);
    ref.current.order = nuevasAlFinal
      ? [...ref.current.order, ...ids]
      : [...ids, ...ref.current.order];
  }

  const byId = new Map(items.map((m) => [m.id, m]));
  return ref.current.order.filter((id) => byId.has(id)).map((id) => byId.get(id));
}
