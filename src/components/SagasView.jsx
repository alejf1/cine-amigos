import { CheckCircleIcon } from "@heroicons/react/24/solid";

const ESTADO = {
  "en-curso": { texto: "En curso", clase: "bg-blue-50 text-blue-700" },
  "sin-empezar": { texto: "Sin empezar", clase: "bg-gray-100 text-gray-700" },
  completa: { texto: "Completa", clase: "bg-green-50 text-green-700" },
};

/** Abanico de hasta 3 pósters de la saga */
function Abanico({ partes }) {
  const tres = partes.slice(0, 3);
  return (
    <div className="relative h-36 sm:h-40" aria-hidden="true">
      {tres.map((m, i) => {
        const giro = tres.length === 1 ? 0 : (i - (tres.length - 1) / 2) * 9;
        return (
          <div
            key={m.id}
            className="absolute bottom-0 left-1/2 w-20 sm:w-24 aspect-[2/3] rounded-lg overflow-hidden bg-gray-200 shadow-md border-2 border-white"
            style={{
              transform: `translateX(calc(-50% + ${(i - (tres.length - 1) / 2) * 38}px)) rotate(${giro}deg)`,
              zIndex: i === Math.floor(tres.length / 2) ? 3 : 1,
            }}
          >
            {m.poster && <img src={m.poster} alt="" loading="lazy" className="w-full h-full object-cover" />}
          </div>
        );
      })}
    </div>
  );
}

/** Grilla de sagas: cada tarjeta muestra tu avance y abre el detalle. */
export default function SagasView({ lista, onOpen, users, currentUser }) {
  if (!lista.length) {
    return (
      <p className="text-center text-gray-500 py-12">
        No hay sagas con 2 o más películas cargadas que coincidan.
      </p>
    );
  }
  return (
    <ul className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
      {lista.map((x) => {
        const pct = Math.round((x.vistas / x.partes.length) * 100);
        const otros = x.completaron.filter((u) => u.id !== currentUser.id);
        return (
          <li key={x.saga.id}>
            <button
              onClick={() => onOpen(x.saga.id)}
              className="w-full h-full text-left bg-white rounded-xl shadow-sm hover:shadow-md transition p-3 flex flex-col"
            >
              <Abanico partes={x.partes} />
              <div className="mt-3 flex items-start justify-between gap-2">
                <h3 className="font-bold leading-tight line-clamp-2">{x.nombre}</h3>
                {x.estado === "completa" && <CheckCircleIcon className="w-5 h-5 text-green-700 shrink-0" aria-label="Completa" />}
              </div>
              <p className="text-xs text-gray-600 mt-0.5">
                {x.partes.length} películas · viste {x.vistas}
              </p>
              <div
                className="mt-2 h-2 rounded-full bg-gray-100 overflow-hidden"
                role="progressbar"
                aria-valuenow={pct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`Avance en ${x.nombre}`}
              >
                <div className={`h-full rounded-full ${x.estado === "completa" ? "bg-green-700" : "bg-blue-600"}`} style={{ width: `${pct}%` }} />
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                <span className={`text-[11px] font-medium px-1.5 py-0.5 rounded ${ESTADO[x.estado].clase}`}>{ESTADO[x.estado].texto}</span>
              </div>
              {x.estado === "en-curso" && x.siguiente && (
                <p className="mt-1.5 text-xs text-gray-700 line-clamp-2">
                  Te toca: <span className="font-semibold">{x.siguiente.titulo}</span>
                </p>
              )}
              {otros.length > 0 && users.length > 1 && (
                <p className="mt-1.5 text-[11px] text-gray-600 line-clamp-2">
                  La completó {otros.map((u) => u.nombre).join(", ")}
                </p>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
