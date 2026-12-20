import { useEffect, useState } from "react";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { XMarkIcon, CheckIcon } from "@heroicons/react/24/outline";
import { DE_SUSCRIPCION, nombrePlataforma } from "../lib/plataformas";

/** Elegir qué plataformas tiene uno (se guarda en su usuario, sirve en cualquier dispositivo). */
export default function MisPlataformas({ open, onClose, actuales, onGuardar }) {
  const [elegidas, setElegidas] = useState(actuales);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (open) setElegidas(actuales);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sólo al abrir
  }, [open]);

  const alternar = (id) => setElegidas((e) => (e.includes(id) ? e.filter((x) => x !== id) : [...e, id]));

  async function guardar() {
    setGuardando(true);
    const ok = await onGuardar(elegidas);
    setGuardando(false);
    if (ok) onClose();
  }

  return (
    <Dialog open={open} onClose={() => !guardando && onClose()} className="relative z-50">
      <DialogBackdrop transition className="fixed inset-0 bg-black/50 transition-opacity duration-200 data-[closed]:opacity-0" />
      <div className="fixed inset-0 flex items-end md:items-center justify-center md:p-6">
        <DialogPanel
          transition
          className="w-full md:max-w-lg max-h-[90dvh] bg-white rounded-t-2xl md:rounded-2xl shadow-xl flex flex-col overflow-hidden transition duration-200 ease-out data-[closed]:translate-y-8 data-[closed]:opacity-0"
        >
          <div className="flex items-center px-2 py-2 border-b min-h-[56px]">
            <span className="w-11" />
            <DialogTitle className="flex-1 text-center font-bold">Mis plataformas</DialogTitle>
            <button
              onClick={onClose}
              className="w-11 h-11 rounded-full flex items-center justify-center text-gray-500 hover:bg-gray-100"
              aria-label="Cerrar"
            >
              <XMarkIcon className="w-6 h-6" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto overscroll-contain p-4">
            <p className="text-sm text-gray-600">
              Marcá las que tenés. Con el filtro «En mis plataformas» vas a ver sólo lo que podés mirar sin pagar
              aparte (las gratis siempre cuentan).
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {DE_SUSCRIPCION.map((id) => {
                const on = elegidas.includes(id);
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => alternar(id)}
                    className={`min-h-[48px] rounded-xl border px-3 flex items-center gap-2 text-sm font-medium text-left ${
                      on ? "border-blue-600 bg-blue-50 text-blue-700" : "border-gray-200 bg-white text-gray-800 hover:bg-gray-50"
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 ${
                        on ? "bg-blue-600 border-blue-600 text-white" : "border-gray-300"
                      }`}
                    >
                      {on && <CheckIcon className="w-3.5 h-3.5" />}
                    </span>
                    {nombrePlataforma(id)}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="border-t p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <button
              onClick={guardar}
              disabled={guardando}
              className="w-full min-h-[48px] rounded-md bg-blue-600 text-white font-semibold hover:bg-blue-700 disabled:opacity-60"
            >
              {guardando ? "Guardando…" : `Guardar${elegidas.length ? ` (${elegidas.length})` : ""}`}
            </button>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
