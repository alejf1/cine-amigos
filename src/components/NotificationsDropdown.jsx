import { useEffect, useRef, useState } from "react";
import { BellIcon } from "@heroicons/react/24/outline";

function haceCuanto(iso) {
  if (!iso) return "";
  const minutos = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutos < 1) return "recién";
  if (minutos < 60) return `hace ${minutos} min`;
  const horas = Math.round(minutos / 60);
  if (horas < 24) return `hace ${horas} h`;
  const dias = Math.round(horas / 24);
  if (dias < 30) return `hace ${dias} d`;
  return new Date(iso).toLocaleDateString("es-AR");
}

export default function NotificationsDropdown({
  notifications,
  markAsRead,
  markAllAsRead,
  unreadTotal,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [marcandoTodas, setMarcandoTodas] = useState(false);
  const ref = useRef(null);

  // Total real de no leídas; si no llegó, se cuentan las de la lista
  const unreadCount =
    typeof unreadTotal === "number"
      ? unreadTotal
      : notifications.filter((n) => !n.leida).length;

  // Cerrar al tocar afuera o con Escape
  useEffect(() => {
    if (!isOpen) return;
    const onPointer = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setIsOpen(false);
    };
    const onKey = (e) => e.key === "Escape" && setIsOpen(false);
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("touchstart", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("touchstart", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [isOpen]);

  async function handleMarkAll() {
    if (!markAllAsRead || marcandoTodas) return;
    setMarcandoTodas(true);
    const ok = await markAllAsRead();
    setMarcandoTodas(false);
    if (!ok) alert("No se pudieron marcar las notificaciones. Probá de nuevo.");
  }

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative bg-gray-100 p-2 rounded-full hover:bg-gray-200 transition"
        aria-label={
          unreadCount > 0
            ? `Notificaciones: ${unreadCount} sin leer`
            : "Notificaciones"
        }
        aria-expanded={isOpen}
      >
        <BellIcon className="w-6 h-6 text-gray-600" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 bg-red-600 text-white text-[10px] font-semibold min-w-[1rem] h-4 px-1 rounded-full flex items-center justify-center">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="fixed left-2 right-2 top-16 sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-80 bg-white border rounded-md shadow-lg overflow-hidden z-50">
          <div className="flex items-center justify-between gap-2 px-4 py-2 border-b bg-gray-50">
            <span className="text-sm font-semibold">
              Notificaciones
              {unreadCount > 0 && (
                <span className="ml-1 font-normal text-gray-500">({unreadCount} sin leer)</span>
              )}
            </span>
            {unreadCount > 0 && (
              <button
                onClick={handleMarkAll}
                disabled={marcandoTodas}
                className="text-xs text-blue-600 hover:text-blue-800 disabled:opacity-50 shrink-0"
              >
                {marcandoTodas ? "Marcando…" : "Marcar todas como leídas"}
              </button>
            )}
          </div>
          <div className="max-h-80 overflow-y-auto">
            {notifications.length > 0 ? (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`px-4 py-2 border-b last:border-b-0 ${
                    n.leida ? "bg-white text-gray-500" : "bg-blue-50/60"
                  }`}
                >
                  <div className="flex items-start gap-2">
                    {!n.leida && (
                      <span className="mt-1.5 w-2 h-2 rounded-full bg-blue-600 shrink-0" aria-hidden="true" />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm break-words">{n.mensaje}</p>
                      <div className="flex items-center gap-3 mt-0.5">
                        <span className="text-[11px] text-gray-400">{haceCuanto(n.created_at)}</span>
                        {!n.leida && (
                          <button
                            onClick={() => markAsRead(n.id)}
                            className="text-xs text-blue-600 hover:text-blue-800"
                          >
                            Marcar como leída
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="px-4 py-3 text-gray-500 text-sm">No hay notificaciones</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
