import { useEffect, useState } from "react";
import { supabase } from "../supabaseClient";

const estrellas = (n) => `${n} ★`;

function formatearFecha(iso) {
  return new Date(iso).toLocaleString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function describir(entrada) {
  if (entrada.accion === "crear") return `Puntuaste con ${estrellas(entrada.rating_nuevo)}`;
  if (entrada.accion === "eliminar") return `Quitaste tu puntuación de ${estrellas(entrada.rating_anterior)}`;
  return `Cambiaste de ${estrellas(entrada.rating_anterior)} a ${estrellas(entrada.rating_nuevo)}`;
}

// Puntuación que se puede recuperar desde cada entrada del historial:
// la anterior si fue un cambio o un borrado, la asignada si fue la primera.
const valorRecuperable = (entrada) => entrada.rating_anterior ?? entrada.rating_nuevo;

/**
 * Historial de puntuaciones del usuario actual para una película (se muestra dentro de la ficha).
 * Se lee de la tabla ratings_historial, que se llena sola con un trigger
 * en la base de datos (ver supabase/historial_puntuaciones.sql).
 */
export default function RatingHistory({ movie, userId, currentRating, onRestore }) {
  const [entradas, setEntradas] = useState([]);
  const [estado, setEstado] = useState("cargando"); // cargando | ok | sin-tabla | error
  const [restaurando, setRestaurando] = useState(null);

  useEffect(() => {
    let cancelado = false;
    async function cargar() {
      const { data, error } = await supabase
        .from("ratings_historial")
        .select("id, accion, rating_anterior, rating_nuevo, creado_en")
        .eq("pelicula_id", movie.id)
        .eq("usuario_id", userId)
        .order("creado_en", { ascending: false })
        .limit(30);
      if (cancelado) return;
      if (error) {
        console.error("Error al leer el historial:", error);
        const noExiste = error.code === "PGRST205" || error.code === "42P01";
        setEstado(noExiste ? "sin-tabla" : "error");
        return;
      }
      setEntradas(data || []);
      setEstado("ok");
    }
    cargar();
    return () => {
      cancelado = true;
    };
    // currentRating: se recarga después de restaurar, para mostrar el cambio nuevo
  }, [movie.id, userId, currentRating]);

  async function restaurar(valor, id) {
    setRestaurando(id);
    await onRestore(valor);
    setRestaurando(null);
  }

  return (
    <div className="rounded-xl border border-gray-200 bg-gray-50 p-3">
      <h4 className="text-sm font-semibold mb-2">Tu historial de puntuaciones</h4>

      {estado === "cargando" && <p className="text-sm text-gray-500">Cargando…</p>}

      {estado === "sin-tabla" && (
        <p className="text-sm text-amber-700 bg-amber-50 rounded p-2">
          El historial todavía no está activado en la base de datos.
        </p>
      )}

      {estado === "error" && (
        <p className="text-sm text-red-600">No se pudo cargar el historial. Probá de nuevo más tarde.</p>
      )}

      {estado === "ok" && entradas.length === 0 && (
        <p className="text-sm text-gray-500">Todavía no hay cambios registrados para esta película.</p>
      )}

      {estado === "ok" && entradas.length > 0 && (
        <ul className="space-y-2 text-sm">
          {entradas.map((e) => {
            const valor = valorRecuperable(e);
            const puedeRestaurar = valor && valor !== currentRating;
            return (
              <li key={e.id} className="flex items-center justify-between gap-2 border-b border-gray-200 last:border-0 pb-2">
                <div>
                  <div>{describir(e)}</div>
                  <div className="text-xs text-gray-400">{formatearFecha(e.creado_en)}</div>
                </div>
                {puedeRestaurar && (
                  <button
                    onClick={() => restaurar(valor, e.id)}
                    disabled={restaurando !== null}
                    className="shrink-0 text-xs px-3 min-h-[36px] rounded-md bg-blue-50 text-blue-700 hover:bg-blue-100 disabled:opacity-50"
                    title={`Volver a puntuar con ${estrellas(valor)}`}
                  >
                    {restaurando === e.id ? "…" : `Volver a ${estrellas(valor)}`}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
