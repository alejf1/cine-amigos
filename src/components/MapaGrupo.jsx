import { useEffect, useMemo, useState } from "react";
import { mapaDelGrupo, bichoRaro } from "../lib/mapa";

// Colores con buen contraste para la inicial en blanco
const COLORES = ["bg-blue-600", "bg-red-600", "bg-green-700", "bg-purple-600", "bg-amber-700", "bg-teal-700", "bg-indigo-600", "bg-pink-700"];

/**
 * Mapa del grupo: cada integrante es una burbuja; los que puntúan parecido quedan cerca.
 * Tocando una burbuja se ven sus afinidades con los demás.
 */
export default function MapaGrupo({ users, movies, currentUser, onOpenProfile }) {
  const { puntos, pares } = useMemo(() => mapaDelGrupo(users, movies), [users, movies]);
  const raro = useMemo(() => bichoRaro(users, pares), [users, pares]);
  const [sel, setSel] = useState(currentUser.id);
  const [listo, setListo] = useState(false);

  // Las burbujas salen del centro hacia su lugar
  useEffect(() => {
    const t = requestAnimationFrame(() => requestAnimationFrame(() => setListo(true)));
    return () => cancelAnimationFrame(t);
  }, []);

  if (users.length < 3 || pares.every((p) => p.porcentaje === null)) return null;

  const pos = Object.fromEntries(puntos.map((p) => [p.usuario.id, p]));
  const color = Object.fromEntries(users.map((u, k) => [u.id, COLORES[k % COLORES.length]]));
  const deSel = pares
    .filter((p) => p.a.id === sel || p.b.id === sel)
    .map((p) => ({ otro: p.a.id === sel ? p.b : p.a, porcentaje: p.porcentaje, enComun: p.enComun, par: p }))
    .sort((x, y) => (y.porcentaje ?? -1) - (x.porcentaje ?? -1));
  const conDato = deSel.filter((x) => x.porcentaje !== null);
  const usuarioSel = users.find((u) => u.id === sel);
  const esYo = sel === currentUser.id;

  return (
    <section className="bg-white p-4 rounded-xl shadow md:col-span-2" aria-labelledby="mapa-grupo">
      <h2 id="mapa-grupo" className="font-bold">Mapa del grupo</h2>
      <p className="text-xs text-gray-500">
        Cuanto más cerca están dos burbujas, más parecido puntúan. Tocá a alguien para ver sus afinidades.
      </p>

      <div className="md:flex md:gap-6 md:items-start mt-3">
        <div className="relative w-full max-w-md mx-auto md:mx-0 aspect-square rounded-2xl bg-gray-50 overflow-hidden shrink-0">
          {/* Líneas */}
          <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {pares
              .filter((p) => p.porcentaje !== null)
              .map((p) => {
                const a = pos[p.a.id];
                const b = pos[p.b.id];
                const activa = p.a.id === sel || p.b.id === sel;
                return (
                  <line
                    key={`${p.a.id}-${p.b.id}`}
                    x1={(listo ? a.x : 0.5) * 100}
                    y1={(listo ? a.y : 0.5) * 100}
                    x2={(listo ? b.x : 0.5) * 100}
                    y2={(listo ? b.y : 0.5) * 100}
                    stroke="currentColor"
                    vectorEffect="non-scaling-stroke"
                    strokeWidth={activa ? 1 + (p.porcentaje / 100) * 3 : 1}
                    className={`transition-all duration-700 motion-reduce:transition-none ${activa ? "text-gray-500" : "text-gray-200"}`}
                  />
                );
              })}
          </svg>

          {/* Porcentajes de la persona elegida (más cerca del otro, para no tapar su burbuja) */}
          {listo &&
            conDato.map(({ otro, porcentaje }) => {
              const a = pos[sel];
              const b = pos[otro.id];
              return (
                <span
                  key={otro.id}
                  className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-white text-gray-800 text-[11px] font-bold px-1.5 py-0.5 shadow pointer-events-none"
                  style={{ left: `${(a.x + (b.x - a.x) * 0.6) * 100}%`, top: `${(a.y + (b.y - a.y) * 0.6) * 100}%` }}
                >
                  {porcentaje}%
                </span>
              );
            })}

          {/* Burbujas */}
          {puntos.map(({ usuario, x, y }) => {
            const activo = usuario.id === sel;
            return (
              <button
                key={usuario.id}
                onClick={() => setSel(usuario.id)}
                aria-pressed={activo}
                aria-label={`${usuario.nombre}${usuario.id === currentUser.id ? " (vos)" : ""}`}
                className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center transition-all duration-700 ease-out motion-reduce:transition-none"
                style={{ left: `${(listo ? x : 0.5) * 100}%`, top: `${(listo ? y : 0.5) * 100}%` }}
              >
                <span
                  className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full ${color[usuario.id]} text-white text-xl font-bold flex items-center justify-center shadow-md transition-transform ${
                    activo ? "ring-4 ring-offset-2 ring-gray-900 scale-110" : ""
                  }`}
                >
                  {usuario.nombre.charAt(0).toUpperCase()}
                </span>
                <span className="mt-1 text-xs font-semibold text-gray-800 bg-white rounded px-1 shadow-sm max-w-[6rem] truncate">
                  {usuario.id === currentUser.id ? "Vos" : usuario.nombre}
                </span>
              </button>
            );
          })}
        </div>

        {/* Detalle de la persona elegida */}
        <div className="mt-4 md:mt-0 flex-1 min-w-0" aria-live="polite">
          <h3 className="font-semibold">{esYo ? "Vos" : usuarioSel?.nombre}</h3>
          {conDato.length === 0 ? (
            <p className="text-sm text-gray-500">Todavía no tiene suficientes películas en común con nadie.</p>
          ) : (
            <>
              <p className="text-sm text-gray-700 mt-1">
                {esYo ? "Estás más cerca de " : "Está más cerca de "}
                <strong>{conDato[0].otro.id === currentUser.id ? "vos" : conDato[0].otro.nombre}</strong> ({conDato[0].porcentaje}%)
                {conDato.length > 1 && (
                  <>
                    {" "}y más lejos de{" "}
                    <strong>
                      {conDato[conDato.length - 1].otro.id === currentUser.id ? "vos" : conDato[conDato.length - 1].otro.nombre}
                    </strong>{" "}
                    ({conDato[conDato.length - 1].porcentaje}%).
                  </>
                )}
              </p>
              <ul className="mt-3 space-y-2">
                {deSel.map(({ otro, porcentaje, enComun }) => (
                  <li key={otro.id} className="flex items-center gap-2 text-sm">
                    <span className={`w-6 h-6 rounded-full ${color[otro.id]} text-white text-xs font-bold flex items-center justify-center shrink-0`}>
                      {otro.nombre.charAt(0).toUpperCase()}
                    </span>
                    <span className="w-20 truncate">{otro.id === currentUser.id ? "Vos" : otro.nombre}</span>
                    <span className="flex-1 h-2 rounded-full bg-gray-100 overflow-hidden">
                      <span className="block h-full rounded-full bg-gray-500" style={{ width: `${porcentaje ?? 0}%` }} />
                    </span>
                    <span className="w-24 text-right text-xs text-gray-600">
                      {porcentaje === null ? `${enComun} en común` : <strong className="text-gray-900">{porcentaje}%</strong>}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {!esYo && (
            <button onClick={() => onOpenProfile(sel)} className="mt-3 min-h-[44px] text-sm font-medium text-blue-700">
              Ver perfil de {usuarioSel?.nombre}
            </button>
          )}
          {raro && (
            <p className="mt-3 text-sm bg-amber-50 text-amber-700 rounded-lg px-3 py-2">
              El bicho raro del grupo: <strong>{raro.usuario.id === currentUser.id ? "vos" : raro.usuario.nombre}</strong>, el que
              menos coincide con los demás ({Math.round(raro.promedio)}% de afinidad promedio).
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
