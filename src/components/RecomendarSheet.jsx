import { useEffect, useState } from "react";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { XMarkIcon, CheckIcon } from "@heroicons/react/24/outline";
import { vio } from "../lib/stats";

/** "Recomendársela a…": elegir a quiénes y una frase opcional. */
export default function RecomendarSheet({ open, onClose, movie, users, currentUser, enviadas, onEnviar }) {
  const [elegidos, setElegidos] = useState([]);
  const [mensaje, setMensaje] = useState("");
  const [estado, setEstado] = useState("");

  useEffect(() => {
    if (open) {
      setElegidos([]);
      setMensaje("");
      setEstado("");
    }
  }, [open]);

  if (!movie) return null;
  const otros = users.filter((u) => u.id !== currentUser.id);
  const motivo = (u) =>
    vio(movie, u.id) ? "Ya la vio" : enviadas.includes(u.id) ? "Ya se la recomendaste" : null;

  async function enviar() {
    setEstado("enviando");
    const ok = await onEnviar(elegidos, mensaje.trim());
    if (!ok) {
      setEstado("error");
      return;
    }
    const nombres = users.filter((u) => elegidos.includes(u.id)).map((u) => u.nombre);
    setEstado(`¡Listo! Le llegó a ${nombres.length > 1 ? `${nombres.slice(0, -1).join(", ")} y ${nombres.at(-1)}` : nombres[0]}`);
    setTimeout(onClose, 1400);
  }

  return (
    <Dialog open={open} onClose={() => estado !== "enviando" && onClose()} className="relative z-[60]">
      <DialogBackdrop transition className="fixed inset-0 bg-black/50 transition-opacity duration-200 data-[closed]:opacity-0" />
      <div className="fixed inset-0 flex items-end md:items-center justify-center md:p-6">
        <DialogPanel
          transition
          className="w-full md:max-w-md max-h-[90dvh] bg-white rounded-t-2xl md:rounded-2xl shadow-xl flex flex-col overflow-hidden transition duration-200 ease-out data-[closed]:translate-y-8 data-[closed]:opacity-0"
        >
          <div className="flex items-center gap-3 px-4 py-3 border-b">
            <span className="w-10 shrink-0 aspect-[2/3] rounded overflow-hidden bg-gray-200">
              {movie.poster && <img src={movie.poster} alt="" className="w-full h-full object-cover" />}
            </span>
            <div className="min-w-0 flex-1">
              <DialogTitle className="font-bold leading-tight">Recomendársela a…</DialogTitle>
              <p className="text-sm text-gray-600 truncate">{movie.titulo}</p>
            </div>
            <button
              onClick={onClose}
              className="w-11 h-11 -mr-2 rounded-full flex items-center justify-center text-gray-500 hover:bg-gray-100"
              aria-label="Cerrar"
            >
              <XMarkIcon className="w-6 h-6" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-4">
            <ul className="space-y-2">
              {otros.map((u) => {
                const no = motivo(u);
                const on = elegidos.includes(u.id);
                return (
                  <li key={u.id}>
                    <button
                      type="button"
                      disabled={!!no}
                      aria-pressed={on}
                      onClick={() => setElegidos((e) => (on ? e.filter((x) => x !== u.id) : [...e, u.id]))}
                      className={`w-full min-h-[56px] flex items-center gap-3 rounded-xl border px-3 text-left ${
                        on ? "border-blue-600 bg-blue-50" : "border-gray-200 bg-white hover:bg-gray-50"
                      } disabled:opacity-60 disabled:hover:bg-white`}
                    >
                      <span className="w-9 h-9 rounded-full bg-gray-800 text-white font-bold flex items-center justify-center shrink-0">
                        {u.nombre.charAt(0).toUpperCase()}
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block font-medium">{u.nombre}</span>
                        {no && <span className="block text-xs text-gray-600">{no}</span>}
                      </span>
                      <span
                        className={`w-6 h-6 rounded-md border-2 flex items-center justify-center shrink-0 ${
                          on ? "bg-blue-600 border-blue-600 text-white" : "border-gray-300"
                        }`}
                      >
                        {on && <CheckIcon className="w-4 h-4" />}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <label className="block">
              <span className="text-sm font-medium">¿Por qué? (opcional)</span>
              <textarea
                value={mensaje}
                onChange={(e) => setMensaje(e.target.value.slice(0, 200))}
                rows={2}
                placeholder="Tenés que verla, te va a encantar…"
                className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-base sm:text-sm focus:border-blue-500 focus:outline-none"
              />
              <span className="block text-right text-xs text-gray-600">{mensaje.length}/200</span>
            </label>
            <p className="text-xs text-gray-600">Le llega un aviso y la película se suma a su lista «Quiero verla».</p>
          </div>

          <div className="border-t p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {estado && estado !== "enviando" && (
              <p className={`mb-2 text-sm text-center ${estado === "error" ? "text-red-700" : "text-green-700"}`} role="status">
                {estado === "error" ? "No se pudo enviar. Probá de nuevo." : estado}
              </p>
            )}
            <button
              onClick={enviar}
              disabled={!elegidos.length || estado === "enviando" || estado.startsWith("¡")}
              className="w-full min-h-[48px] rounded-md bg-blue-600 text-white font-semibold hover:bg-blue-700 disabled:opacity-60"
            >
              {estado === "enviando" ? "Enviando…" : elegidos.length > 1 ? `Recomendar a ${elegidos.length}` : "Recomendar"}
            </button>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
