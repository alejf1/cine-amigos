import { useState } from "react";
import { PlusIcon } from "@heroicons/react/24/outline";
import { peliculasDelDirector, buscarCargada } from "../lib/tmdb";

/**
 * "Más de [director]": su filmografía en TMDB que todavía no está en la app.
 * Se consulta sólo cuando alguien la pide, para no gastar llamadas de más.
 */
export default function MasDelDirector({ director, movies, onAdd }) {
  const [estado, setEstado] = useState("inicial"); // inicial | cargando | listo | error
  const [lista, setLista] = useState([]);

  if (!director || director === "Desconocido") return null;

  async function cargar() {
    setEstado("cargando");
    try {
      const todas = await peliculasDelDirector(director);
      setLista(todas.filter((p) => !buscarCargada(movies, { titulo: p.titulo, tituloOriginal: p.tituloOriginal, anio: p.anio })));
      setEstado("listo");
    } catch {
      setEstado("error");
    }
  }

  if (estado === "inicial" || estado === "cargando") {
    return (
      <button
        onClick={cargar}
        disabled={estado === "cargando"}
        className="w-full min-h-[44px] rounded-md border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60"
      >
        {estado === "cargando" ? "Buscando…" : `Ver más películas de ${director}`}
      </button>
    );
  }

  return (
    <section>
      <h3 className="font-semibold">Más de {director}</h3>
      {estado === "error" ? (
        <p className="text-sm text-red-700 mt-1">
          No pudimos traer su filmografía.{" "}
          <button onClick={cargar} className="underline font-medium">Reintentar</button>
        </p>
      ) : lista.length === 0 ? (
        <p className="text-sm text-gray-500 mt-1">Ya están cargadas todas sus películas.</p>
      ) : (
        <>
          <p className="text-xs text-gray-500 mb-2">Todavía no están en la app. Tocá una para agregarla.</p>
          <div className="-mx-4 px-4 md:mx-0 md:px-0 overflow-x-auto no-scrollbar">
            <div className="flex gap-3">
              {lista.map((p) => (
                <button
                  key={p.id}
                  onClick={() => onAdd(p.id)}
                  className="w-24 shrink-0 text-left self-start"
                  aria-label={`Agregar ${p.titulo}`}
                >
                  <div className="relative aspect-[2/3] rounded-lg overflow-hidden bg-gray-200 shadow-sm">
                    {p.poster ? (
                      <img src={p.poster} alt="" loading="lazy" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[11px] text-gray-500 p-1 text-center">
                        {p.titulo}
                      </div>
                    )}
                    <span className="absolute bottom-1 right-1 w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center shadow">
                      <PlusIcon className="w-4 h-4" />
                    </span>
                  </div>
                  <div className="mt-1 text-xs font-medium leading-tight line-clamp-2">{p.titulo}</div>
                  <div className="text-[11px] text-gray-500">{p.anio}</div>
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
