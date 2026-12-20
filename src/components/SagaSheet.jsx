import { useEffect, useState } from "react";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { XMarkIcon, PlusIcon } from "@heroicons/react/24/outline";
import { CheckCircleIcon, BookmarkIcon, StarIcon } from "@heroicons/react/24/solid";
import { vio, quiereVer, promedio } from "../lib/stats";
import { partesDeSaga, buscarCargada } from "../lib/tmdb";
import { formatearDuracion } from "../lib/generos";

/** Detalle de una saga: partes en orden, quién la completó y las que faltan cargar. */
export default function SagaSheet({ open, onClose, resumen, users, currentUser, movies, onOpenMovie, onAddFromTmdb }) {
  const [faltan, setFaltan] = useState({ estado: "nada", lista: [] });
  const coleccion = resumen?.saga.coleccion_tmdb_id;

  useEffect(() => {
    if (!open || !coleccion) {
      setFaltan({ estado: "nada", lista: [] });
      return;
    }
    let vigente = true;
    setFaltan({ estado: "cargando", lista: [] });
    partesDeSaga(coleccion)
      .then((ps) => {
        if (!vigente) return;
        const lista = ps.filter((p) => !buscarCargada(movies, { titulo: p.titulo, tituloOriginal: p.tituloOriginal, anio: p.anio }));
        setFaltan({ estado: "listo", lista });
      })
      .catch(() => vigente && setFaltan({ estado: "error", lista: [] }));
    return () => {
      vigente = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- al abrir otra saga
  }, [open, coleccion]);

  if (!resumen) return null;
  const { partes, nombre } = resumen;
  const horas = Math.round(partes.reduce((s, m) => s + (m.duracion || 0), 0) / 60);
  const avance = users
    .map((u) => ({ u, n: partes.filter((m) => vio(m, u.id)).length }))
    .sort((a, b) => b.n - a.n || a.u.nombre.localeCompare(b.u.nombre));

  return (
    <Dialog open={open} onClose={onClose} className="relative z-50">
      <DialogBackdrop transition className="fixed inset-0 bg-black/50 transition-opacity duration-200 data-[closed]:opacity-0" />
      <div className="fixed inset-0 flex items-end md:items-center justify-center md:p-6">
        <DialogPanel
          transition
          className="w-full md:max-w-xl h-[92dvh] md:h-auto md:max-h-[90vh] bg-white rounded-t-2xl md:rounded-2xl shadow-xl flex flex-col overflow-hidden transition duration-200 ease-out data-[closed]:translate-y-8 data-[closed]:opacity-0"
        >
          <div className="flex items-start gap-2 px-4 pt-4 pb-3 border-b">
            <div className="flex-1 min-w-0">
              <DialogTitle className="text-xl font-bold leading-tight">{nombre}</DialogTitle>
              <p className="text-sm text-gray-600">
                {partes.length} películas cargadas{horas ? ` · ${horas} h en total` : ""}
              </p>
            </div>
            <button
              onClick={onClose}
              className="w-11 h-11 -mr-2 -mt-1 rounded-full flex items-center justify-center text-gray-500 hover:bg-gray-100 shrink-0"
              aria-label="Cerrar"
            >
              <XMarkIcon className="w-6 h-6" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-5">
            {/* Partes en orden */}
            <ol className="space-y-2">
              {partes.map((m, i) => {
                const lavi = vio(m, currentUser.id);
                const quiero = quiereVer(m, currentUser.id);
                const siguiente = resumen.siguiente?.id === m.id && resumen.vistas > 0;
                return (
                  <li key={m.id}>
                    <button
                      onClick={() => onOpenMovie(m)}
                      className={`w-full min-h-[72px] flex items-center gap-3 rounded-xl border p-2 text-left hover:bg-gray-50 ${
                        siguiente ? "border-blue-600 bg-blue-50" : "border-gray-200"
                      }`}
                    >
                      <span className="w-6 text-center text-sm font-bold text-gray-600 shrink-0">{i + 1}</span>
                      <span className="w-11 shrink-0 aspect-[2/3] rounded overflow-hidden bg-gray-200">
                        {m.poster && <img src={m.poster} alt="" loading="lazy" className="w-full h-full object-cover" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        {siguiente && <span className="block text-[11px] font-semibold text-blue-700 uppercase">Te toca</span>}
                        <span className="block text-sm font-semibold leading-snug">{m.titulo}</span>
                        <span className="text-xs text-gray-600 flex flex-wrap items-center gap-x-2">
                          {[m.anio, formatearDuracion(m.duracion)].filter(Boolean).join(" · ")}
                          {m.ratings?.length > 0 && (
                            <span className="inline-flex items-center gap-0.5">
                              <StarIcon className="w-3.5 h-3.5 text-yellow-400" aria-hidden="true" />
                              {promedio(m).toFixed(1)}
                            </span>
                          )}
                        </span>
                      </span>
                      {lavi ? (
                        <span className="flex items-center gap-1 text-xs font-medium text-green-700 shrink-0">
                          <CheckCircleIcon className="w-5 h-5" /> Vista
                        </span>
                      ) : quiero ? (
                        <span className="flex items-center gap-1 text-xs font-medium text-blue-700 shrink-0">
                          <BookmarkIcon className="w-4 h-4" /> Quiero
                        </span>
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ol>

            {/* Avance del grupo */}
            <section>
              <h3 className="font-semibold">Cómo va cada uno</h3>
              <ul className="mt-2 space-y-2">
                {avance.map(({ u, n }) => (
                  <li key={u.id} className="flex items-center gap-2 text-sm">
                    <span className="w-20 truncate">{u.id === currentUser.id ? "Vos" : u.nombre}</span>
                    <span className="flex-1 h-2 rounded-full bg-gray-100 overflow-hidden">
                      <span
                        className={`block h-full rounded-full ${n === partes.length ? "bg-green-700" : "bg-blue-600"}`}
                        style={{ width: `${(n / partes.length) * 100}%` }}
                      />
                    </span>
                    <span className="w-12 text-right text-xs text-gray-600">
                      {n}/{partes.length}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Las que faltan cargar */}
            {coleccion && (
              <section>
                <h3 className="font-semibold">Faltan en la app</h3>
                {faltan.estado === "cargando" && <p className="text-sm text-gray-500 mt-1">Buscando el resto de la saga…</p>}
                {faltan.estado === "error" && <p className="text-sm text-gray-600 mt-1">No pudimos consultar el resto de la saga.</p>}
                {faltan.estado === "listo" &&
                  (faltan.lista.length === 0 ? (
                    <p className="text-sm text-gray-600 mt-1">Ya están cargadas todas las películas de la saga.</p>
                  ) : (
                    <ul className="mt-2 space-y-2">
                      {faltan.lista.map((p) => (
                        <li key={p.id}>
                          <button
                            onClick={() => onAddFromTmdb(p.id)}
                            className="w-full min-h-[56px] flex items-center gap-3 rounded-xl border border-dashed border-gray-300 p-2 text-left hover:bg-gray-50"
                          >
                            <span className="w-9 shrink-0 aspect-[2/3] rounded overflow-hidden bg-gray-200">
                              {p.poster && <img src={p.poster} alt="" loading="lazy" className="w-full h-full object-cover" />}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-sm font-medium leading-snug">{p.titulo}</span>
                              <span className="text-xs text-gray-600">{p.anio}</span>
                            </span>
                            <span className="flex items-center gap-1 text-sm font-medium text-blue-700 shrink-0">
                              <PlusIcon className="w-4 h-4" /> Agregar
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ))}
              </section>
            )}
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
