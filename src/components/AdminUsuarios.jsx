import { useEffect, useState } from "react";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { XMarkIcon, ArrowLeftIcon, PlusIcon, PencilSquareIcon, TrashIcon, EyeIcon, EyeSlashIcon, ShieldCheckIcon, ArrowPathIcon } from "@heroicons/react/24/outline";
import { supabase } from "../supabaseClient";

const COLORES = ["bg-blue-600", "bg-red-600", "bg-green-700", "bg-purple-600", "bg-amber-700", "bg-teal-700", "bg-indigo-600", "bg-pink-700"];

// Un PIN de 4 números que no use nadie
function pinAlAzar(usados) {
  for (let i = 0; i < 200; i++) {
    const p = String(Math.floor(Math.random() * 10000)).padStart(4, "0");
    if (!usados.includes(p) && !/^(\d)\1{3}$/.test(p) && !["1234", "4321", "0000"].includes(p)) return p;
  }
  return "";
}

function mensajeDeError(error) {
  return error?.message?.replace(/^.*?:\s*/, "") || "No se pudo guardar. Probá de nuevo.";
}

/** Administración de perfiles: sólo para el administrador principal. */
export default function AdminUsuarios({ open, onClose, admin, onCambio, onPropioPin }) {
  const [lista, setLista] = useState([]);
  const [vista, setVista] = useState("lista"); // lista | form | eliminar
  const [editando, setEditando] = useState(null); // usuario o null (nuevo)
  const [nombre, setNombre] = useState("");
  const [pin, setPin] = useState("");
  const [cambiarPin, setCambiarPin] = useState(false);
  const [verPin, setVerPin] = useState({});
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [confirmacion, setConfirmacion] = useState("");

  async function cargar() {
    const { data } = await supabase.from("usuarios").select("id, nombre, pin, es_admin").order("nombre");
    setLista(data || []);
  }

  useEffect(() => {
    if (!open) return;
    setVista("lista");
    setAviso("");
    setVerPin({});
    cargar();
  }, [open]);

  const usados = lista.map((u) => u.pin);

  function abrirForm(u) {
    setEditando(u);
    setNombre(u?.nombre || "");
    setPin(u ? "" : pinAlAzar(usados));
    setCambiarPin(!u);
    setError("");
    setVista("form");
  }

  async function guardar(e) {
    e.preventDefault();
    setError("");
    if (nombre.trim().length < 2) return setError("Poné un nombre de al menos 2 letras.");
    if ((cambiarPin || !editando) && !/^\d{4}$/.test(pin)) return setError("El PIN tiene que ser de 4 números.");
    setGuardando(true);
    const nuevoPin = cambiarPin || !editando ? pin : null;
    const { error: err } = editando
      ? await supabase.rpc("admin_editar_usuario", {
          p_admin: admin.id,
          p_admin_pin: admin.pin,
          p_id: editando.id,
          p_nombre: nombre.trim(),
          p_pin: nuevoPin,
        })
      : await supabase.rpc("admin_crear_usuario", {
          p_admin: admin.id,
          p_admin_pin: admin.pin,
          p_nombre: nombre.trim(),
          p_pin: pin,
        });
    setGuardando(false);
    if (err) return setError(mensajeDeError(err));
    if (editando?.id === admin.id && nuevoPin) onPropioPin?.(nuevoPin); // si se cambió su propio PIN
    setAviso(
      editando
        ? `Listo: se guardaron los cambios de ${nombre.trim()}${nuevoPin ? `. Su PIN nuevo es ${nuevoPin}` : ""}.`
        : `Listo: ${nombre.trim()} ya puede entrar con el PIN ${pin}.`,
    );
    await cargar();
    onCambio?.();
    setVista("lista");
  }

  async function eliminar() {
    setGuardando(true);
    const { error: err } = await supabase.rpc("admin_eliminar_usuario", {
      p_admin: admin.id,
      p_admin_pin: admin.pin,
      p_id: editando.id,
    });
    setGuardando(false);
    if (err) return setError(mensajeDeError(err));
    setAviso(`Se eliminó el perfil de ${editando.nombre}.`);
    await cargar();
    onCambio?.();
    setVista("lista");
  }

  const campo = "mt-1 w-full min-h-[44px] rounded-lg border border-gray-300 bg-white px-3 text-base sm:text-sm focus:border-blue-500 focus:outline-none";

  return (
    <Dialog open={open} onClose={() => !guardando && onClose()} className="relative z-50">
      <DialogBackdrop transition className="fixed inset-0 bg-black/50 transition-opacity duration-200 data-[closed]:opacity-0" />
      <div className="fixed inset-0 flex items-end md:items-center justify-center md:p-6">
        <DialogPanel
          transition
          className="w-full md:max-w-lg max-h-[92dvh] bg-white rounded-t-2xl md:rounded-2xl shadow-xl flex flex-col overflow-hidden transition duration-200 ease-out data-[closed]:translate-y-8 data-[closed]:opacity-0"
        >
          <div className="flex items-center px-2 py-2 border-b min-h-[56px]">
            {vista !== "lista" ? (
              <button
                onClick={() => setVista("lista")}
                disabled={guardando}
                className="w-11 h-11 rounded-full flex items-center justify-center text-gray-600 hover:bg-gray-100"
                aria-label="Volver a la lista"
              >
                <ArrowLeftIcon className="w-6 h-6" />
              </button>
            ) : (
              <span className="w-11" />
            )}
            <DialogTitle className="flex-1 text-center font-bold">
              {vista === "form" ? (editando ? `Editar a ${editando.nombre}` : "Nuevo perfil") : vista === "eliminar" ? "Eliminar perfil" : "Perfiles del grupo"}
            </DialogTitle>
            <button
              onClick={onClose}
              disabled={guardando}
              className="w-11 h-11 rounded-full flex items-center justify-center text-gray-500 hover:bg-gray-100"
              aria-label="Cerrar"
            >
              <XMarkIcon className="w-6 h-6" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-4">
            {vista === "lista" && (
              <>
                {aviso && (
                  <p className="text-sm text-green-700 bg-green-50 rounded-lg px-3 py-2" role="status">
                    {aviso}
                  </p>
                )}
                <ul className="divide-y rounded-xl border">
                  {lista.map((u, i) => (
                    <li key={u.id} className="flex items-center gap-3 px-3 py-2.5 min-h-[64px]">
                      <span className={`w-10 h-10 rounded-full ${COLORES[i % COLORES.length]} text-white font-bold flex items-center justify-center shrink-0`}>
                        {u.nombre.charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold flex items-center gap-1.5">
                          <span className="truncate">{u.nombre}</span>
                          {u.es_admin && (
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 shrink-0">
                              <ShieldCheckIcon className="w-3.5 h-3.5" /> Admin
                            </span>
                          )}
                        </p>
                        <button
                          onClick={() => setVerPin((v) => ({ ...v, [u.id]: !v[u.id] }))}
                          className="text-xs text-gray-600 inline-flex items-center gap-1 min-h-[28px]"
                          aria-label={verPin[u.id] ? `Ocultar el PIN de ${u.nombre}` : `Ver el PIN de ${u.nombre}`}
                        >
                          {verPin[u.id] ? <EyeSlashIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                          PIN: <span className="font-mono tracking-widest">{verPin[u.id] ? u.pin : "••••"}</span>
                        </button>
                      </div>
                      <button
                        onClick={() => abrirForm(u)}
                        className="w-11 h-11 rounded-full flex items-center justify-center text-gray-600 hover:bg-gray-100"
                        aria-label={`Editar a ${u.nombre}`}
                      >
                        <PencilSquareIcon className="w-5 h-5" />
                      </button>
                      {!u.es_admin && (
                        <button
                          onClick={() => {
                            setEditando(u);
                            setConfirmacion("");
                            setError("");
                            setVista("eliminar");
                          }}
                          className="w-11 h-11 rounded-full flex items-center justify-center text-red-700 hover:bg-red-50"
                          aria-label={`Eliminar a ${u.nombre}`}
                        >
                          <TrashIcon className="w-5 h-5" />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-gray-600">
                  Sólo vos podés crear, modificar o eliminar perfiles. La app lo controla en la base de datos, no sólo en pantalla.
                </p>
              </>
            )}

            {vista === "form" && (
              <form id="form-perfil" onSubmit={guardar} className="space-y-4">
                <label className="block">
                  <span className="text-sm font-medium">Nombre</span>
                  <input className={campo} value={nombre} onChange={(e) => setNombre(e.target.value.slice(0, 30))} autoFocus />
                </label>
                {editando && (
                  <label className="flex items-center gap-2 text-sm min-h-[44px]">
                    <input
                      type="checkbox"
                      checked={cambiarPin}
                      onChange={(e) => {
                        setCambiarPin(e.target.checked);
                        if (e.target.checked && !pin) setPin(pinAlAzar(usados));
                      }}
                      className="w-5 h-5"
                    />
                    Cambiarle el PIN
                  </label>
                )}
                {(cambiarPin || !editando) && (
                  <label className="block">
                    <span className="text-sm font-medium">PIN (4 números)</span>
                    <div className="mt-1 flex gap-2">
                      <input
                        className={`${campo} mt-0 font-mono tracking-[0.4em] text-center text-lg`}
                        inputMode="numeric"
                        value={pin}
                        onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                        aria-describedby="pin-ayuda"
                      />
                      <button
                        type="button"
                        onClick={() => setPin(pinAlAzar(usados))}
                        className="shrink-0 min-h-[44px] px-3 rounded-lg bg-gray-100 text-gray-800 text-sm font-medium hover:bg-gray-200 inline-flex items-center gap-1"
                      >
                        <ArrowPathIcon className="w-4 h-4" /> Otro
                      </button>
                    </div>
                    <span id="pin-ayuda" className="block mt-1 text-xs text-gray-600">
                      No puede repetirse con el de otra persona. Pasáselo por privado.
                    </span>
                  </label>
                )}
                {error && (
                  <p className="text-sm text-red-700 bg-red-50 rounded-lg px-3 py-2" role="alert">
                    {error}
                  </p>
                )}
              </form>
            )}

            {vista === "eliminar" && editando && (
              <div className="space-y-3">
                <p className="text-sm text-gray-800">
                  Se va a eliminar el perfil de <strong>{editando.nombre}</strong> con todo lo suyo: vistas, puntuaciones, comentarios,
                  reacciones, listas y recomendaciones. <strong>No se puede deshacer.</strong>
                </p>
                <p className="text-sm text-gray-700">Las películas que subió quedan en la app, sin autor.</p>
                <label className="block">
                  <span className="text-sm font-medium">Escribí «{editando.nombre}» para confirmar</span>
                  <input className={campo} value={confirmacion} onChange={(e) => setConfirmacion(e.target.value)} />
                </label>
                {error && (
                  <p className="text-sm text-red-700 bg-red-50 rounded-lg px-3 py-2" role="alert">
                    {error}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="border-t p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {vista === "lista" && (
              <button
                onClick={() => abrirForm(null)}
                className="w-full min-h-[48px] rounded-md bg-blue-600 text-white font-semibold hover:bg-blue-700 inline-flex items-center justify-center gap-2"
              >
                <PlusIcon className="w-5 h-5" /> Nuevo perfil
              </button>
            )}
            {vista === "form" && (
              <button
                type="submit"
                form="form-perfil"
                disabled={guardando}
                className="w-full min-h-[48px] rounded-md bg-blue-600 text-white font-semibold hover:bg-blue-700 disabled:opacity-60"
              >
                {guardando ? "Guardando…" : editando ? "Guardar cambios" : "Crear perfil"}
              </button>
            )}
            {vista === "eliminar" && (
              <button
                onClick={eliminar}
                disabled={guardando || confirmacion.trim().toLowerCase() !== editando?.nombre.toLowerCase()}
                className="w-full min-h-[48px] rounded-md bg-red-700 text-white font-semibold hover:bg-red-800 disabled:opacity-50"
              >
                {guardando ? "Eliminando…" : `Eliminar a ${editando?.nombre}`}
              </button>
            )}
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
