import { lazy, Suspense, useEffect } from "react";

const MapaMundo = lazy(() => import("./MapaMundo"));

/** Caja del "mapa cinéfilo": carga el mapa sólo cuando se muestra y pide completar los países que falten. */
export default function MundoCinefilo({ titulo, subtitulo, movies, sujeto, onOpen, progreso, onAsegurar }) {
  useEffect(() => {
    onAsegurar?.();
  }, [onAsegurar]);

  return (
    <section className="bg-white rounded-xl shadow-sm p-4 min-w-0">
      <h2 className="font-bold">{titulo}</h2>
      {subtitulo && <p className="text-xs text-gray-500">{subtitulo}</p>}
      <div className="mt-3">
        <Suspense fallback={<div className="aspect-[800/420] rounded-xl bg-gray-100 animate-pulse" aria-label="Cargando el mapa" />}>
          <MapaMundo movies={movies} sujeto={sujeto} onOpen={onOpen} progreso={progreso} />
        </Suspense>
      </div>
    </section>
  );
}
