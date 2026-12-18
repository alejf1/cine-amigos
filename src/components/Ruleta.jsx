import { useCallback, useEffect, useRef, useState } from "react";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { XMarkIcon, ArrowPathIcon } from "@heroicons/react/24/outline";
import { StarIcon } from "@heroicons/react/24/solid";
import { formatearDuracion } from "../lib/generos";

const ANCHO = 112; // ancho de cada póster (px)
const SEPARACION = 12;
const PASO = ANCHO + SEPARACION;
const VUELTAS = 5; // cuántas veces pasa la lista completa antes de frenar
const DURACION = 4200; // ms

const sinAnimaciones = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * Ruleta: los pósters pasan rápido y van frenando hasta caer en una película al azar.
 * Si el sistema pide reducir el movimiento, muestra el resultado sin animación.
 */
export default function Ruleta({ open, onClose, candidatas, onOpen }) {
  const n = candidatas.length;
  const cinta = Array.from({ length: (VUELTAS + 2) * n }, (_, i) => candidatas[i % n]);
  const observador = useRef(null);
  const [ancho, setAncho] = useState(0);
  const [pos, setPos] = useState({ indice: 0, animar: false });
  const [girando, setGirando] = useState(false);
  const [ganadora, setGanadora] = useState(null);

  // Desplazamiento para que el póster `i` quede centrado bajo la flecha
  const desplazamiento = (i) => i * PASO + ANCHO / 2 - ancho / 2;

  // El panel se monta un instante después de abrir: se mide cuando aparece y si cambia de tamaño
  const contRef = useCallback((nodo) => {
    observador.current?.disconnect();
    if (!nodo) return;
    setAncho(nodo.clientWidth);
    observador.current = new ResizeObserver(() => setAncho(nodo.clientWidth));
    observador.current.observe(nodo);
  }, []);

  function girar() {
    if (n === 0) return;
    const elegida = Math.floor(Math.random() * n);
    setGanadora(null);
    if (sinAnimaciones()) {
      setPos({ indice: VUELTAS * n + elegida, animar: false });
      setGanadora(candidatas[elegida]);
      return;
    }
    // Arranca desde la primera vuelta (sin animar) y en el cuadro siguiente sale disparada
    setGirando(true);
    setPos((p) => ({ indice: p.indice % n, animar: false }));
    requestAnimationFrame(() =>
      requestAnimationFrame(() => setPos({ indice: VUELTAS * n + elegida, animar: true })),
    );
  }

  function alTerminar(e) {
    if (e.target !== e.currentTarget || !girando) return;
    setGirando(false);
    const g = candidatas[pos.indice % n];
    setGanadora(g);
    navigator.vibrate?.(30);
  }

  // Al abrir, gira sola
  useEffect(() => {
    if (open && ancho) girar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, ancho > 0]);

  useEffect(() => {
    if (!open) {
      setGanadora(null);
      setGirando(false);
      setPos({ indice: 0, animar: false });
    }
  }, [open]);

  const m = ganadora?.movie;

  return (
    <Dialog open={open} onClose={onClose} className="relative z-50">
      <DialogBackdrop transition className="fixed inset-0 bg-black/60 transition-opacity duration-200 data-[closed]:opacity-0" />
      <div className="fixed inset-0 flex items-end md:items-center justify-center md:p-6">
        <DialogPanel
          transition
          className="w-full md:max-w-2xl bg-white rounded-t-2xl md:rounded-2xl shadow-xl overflow-hidden pb-[env(safe-area-inset-bottom)] transition duration-200 ease-out data-[closed]:translate-y-8 data-[closed]:opacity-0 md:data-[closed]:translate-y-0 md:data-[closed]:scale-95"
        >
          <div className="flex items-center px-2 py-2 border-b">
            <span className="w-11" />
            <DialogTitle className="flex-1 text-center font-bold">Ruleta</DialogTitle>
            <button
              onClick={onClose}
              className="w-11 h-11 rounded-full flex items-center justify-center text-gray-500 hover:bg-gray-100"
              aria-label="Cerrar"
            >
              <XMarkIcon className="w-6 h-6" />
            </button>
          </div>

          <p className="text-sm text-gray-600 text-center px-4 pt-3">
            Entre las {n} mejores opciones para ustedes.
          </p>

          {/* Cinta de pósters */}
          <div ref={contRef} className="relative mt-3 overflow-hidden py-3" aria-hidden="true">
            <div className="absolute left-1/2 -translate-x-1/2 top-0 z-10 w-0 h-0 border-x-[10px] border-x-transparent border-t-[12px] border-t-red-600" />
            <div className="absolute left-1/2 -translate-x-1/2 bottom-0 z-10 w-0 h-0 border-x-[10px] border-x-transparent border-b-[12px] border-b-red-600" />
            <div
              className="flex"
              style={{
                gap: SEPARACION,
                transform: `translateX(${-desplazamiento(pos.indice)}px)`,
                transition: pos.animar ? `transform ${DURACION}ms cubic-bezier(0.12, 0.75, 0.15, 1)` : "none",
              }}
              onTransitionEnd={alTerminar}
            >
              {cinta.map((x, i) => {
                const destacada = !girando && ganadora && i === pos.indice;
                return (
                  <div
                    key={i}
                    style={{ width: ANCHO }}
                    className={`shrink-0 aspect-[2/3] rounded-lg overflow-hidden bg-gray-200 shadow transition ${
                      destacada ? "ring-4 ring-red-600 scale-105" : ganadora && !girando ? "opacity-50" : ""
                    }`}
                  >
                    {x.movie.poster ? (
                      <img src={x.movie.poster} alt="" className="w-full h-full object-cover" draggable={false} />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-gray-600 p-2 text-center">
                        {x.movie.titulo}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Resultado */}
          <div className="px-4 pt-2 pb-4 min-h-[148px]" aria-live="polite">
            {m ? (
              <div className="text-center">
                <p className="text-xs uppercase tracking-wide text-red-700 font-semibold">Les tocó</p>
                <h2 className="text-xl font-bold leading-tight mt-0.5">{m.titulo}</h2>
                <p className="text-sm text-gray-600 mt-0.5 flex items-center justify-center gap-1 flex-wrap">
                  {[m.anio, formatearDuracion(m.duracion)].filter(Boolean).join(" · ")}
                  {ganadora.votos > 0 && (
                    <span className="flex items-center gap-0.5">
                      · <StarIcon className="w-4 h-4 text-yellow-400" /> {ganadora.promedio.toFixed(1)}
                    </span>
                  )}
                </p>
                <div className="grid grid-cols-2 gap-2 mt-3 max-w-sm mx-auto">
                  <button
                    onClick={() => onOpen(m)}
                    className="min-h-[48px] rounded-md bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
                  >
                    Ver ficha
                  </button>
                  <button
                    onClick={girar}
                    className="min-h-[48px] rounded-md bg-gray-100 text-gray-800 text-sm font-medium hover:bg-gray-200 flex items-center justify-center gap-1.5"
                  >
                    <ArrowPathIcon className="w-4 h-4" /> Girar de nuevo
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-center text-gray-500 pt-10">{girando ? "Girando…" : ""}</p>
            )}
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
