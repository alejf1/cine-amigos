import { useEffect, useState } from "react";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { PlayCircleIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { trailerDe } from "../lib/tmdb";

/**
 * Botón "Ver tráiler". Si TMDB tiene el tráiler, se reproduce acá mismo;
 * si no, abre la búsqueda en YouTube.
 */
export default function Trailer({ tmdbId, titulo, anio, className = "" }) {
  const [clave, setClave] = useState(undefined); // undefined: buscando · null: no hay
  const [abierto, setAbierto] = useState(false);

  useEffect(() => {
    let vigente = true;
    setClave(tmdbId ? undefined : null);
    if (tmdbId) trailerDe(tmdbId).then((k) => vigente && setClave(k));
    return () => {
      vigente = false;
    };
  }, [tmdbId]);

  const busqueda = `https://www.youtube.com/results?search_query=${encodeURIComponent(`${titulo} ${anio || ""} trailer`)}`;
  const clases = `inline-flex items-center gap-2 min-h-[44px] px-4 rounded-md bg-gray-900 text-white text-sm font-medium hover:bg-black ${className}`;

  if (!clave) {
    return (
      <a href={busqueda} target="_blank" rel="noopener noreferrer" className={clases} aria-busy={clave === undefined}>
        <PlayCircleIcon className="w-5 h-5" /> Ver tráiler
      </a>
    );
  }

  return (
    <>
      <button type="button" onClick={() => setAbierto(true)} className={clases}>
        <PlayCircleIcon className="w-5 h-5" /> Ver tráiler
      </button>
      <Dialog open={abierto} onClose={() => setAbierto(false)} className="relative z-[70]">
        <DialogBackdrop className="fixed inset-0 bg-black/85" />
        <div className="fixed inset-0 flex items-center justify-center p-0 sm:p-6">
          <DialogPanel className="w-full max-w-4xl bg-black sm:rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-3 py-2 text-[#fff]">
              <DialogTitle className="text-sm font-semibold truncate">Tráiler · {titulo}</DialogTitle>
              <button
                onClick={() => setAbierto(false)}
                className="w-11 h-11 rounded-full flex items-center justify-center hover:bg-[#ffffff1a]"
                aria-label="Cerrar tráiler"
              >
                <XMarkIcon className="w-7 h-7" />
              </button>
            </div>
            <div className="aspect-video bg-black sm:rounded-xl overflow-hidden">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${clave}?autoplay=1&rel=0&playsinline=1`}
                title={`Tráiler de ${titulo}`}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
                className="w-full h-full"
              />
            </div>
          </DialogPanel>
        </div>
      </Dialog>
    </>
  );
}
