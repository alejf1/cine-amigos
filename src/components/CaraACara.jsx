import { useMemo, useState } from "react";
import { StarIcon } from "@heroicons/react/24/solid";
import MiniPoster from "./MiniPoster";
import { caraACara, MIN_EN_COMUN } from "../lib/stats";

function Avatar({ nombre, color }) {
  return (
    <span className={`w-12 h-12 rounded-full ${color} text-white text-xl font-bold flex items-center justify-center shrink-0`}>
      {nombre.charAt(0).toUpperCase()}
    </span>
  );
}

function Votos({ n }) {
  return (
    <span className="inline-flex items-center gap-0.5 font-semibold">
      {n}
      <StarIcon className="w-3.5 h-3.5 text-yellow-400" aria-hidden="true" />
    </span>
  );
}

function Tarjeta({ titulo, subtitulo, children }) {
  return (
    <section className="bg-white rounded-xl shadow-sm p-4 min-w-0">
      <h2 className="font-bold">{titulo}</h2>
      {subtitulo && <p className="text-xs text-gray-500">{subtitulo}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

function FilaPosters({ items, onOpen, vacio, pie }) {
  if (!items.length) return <p className="text-sm text-gray-500">{vacio}</p>;
  return (
    <div className="-mx-4 px-4 overflow-x-auto no-scrollbar">
      <div className="flex gap-3">
        {items.slice(0, 15).map((x) => {
          const m = x.movie || x;
          return (
            <MiniPoster key={m.id} movie={m} onOpen={onOpen} className="w-24">
              {pie && <div className="text-[11px] text-gray-600 mt-0.5">{pie(x)}</div>}
            </MiniPoster>
          );
        })}
      </div>
    </div>
  );
}

/** Comparación entre vos y otra persona del grupo. */
export default function CaraACara({ yo, otro, movies, onOpen }) {
  const c = useMemo(() => caraACara(yo.id, otro.id, movies), [yo.id, otro.id, movies]);
  const [todosDesacuerdos, setTodosDesacuerdos] = useState(false);
  const pct = c.afinidad.porcentaje;
  const dif = c.promedioYo != null ? c.promedioOtro - c.promedioYo : 0;
  const exigencia =
    c.enComun === 0
      ? null
      : Math.abs(dif) < 0.2
        ? "Ponen estrellas parecido."
        : dif > 0
          ? `${otro.nombre} pone más estrellas que vos.`
          : `Vos ponés más estrellas que ${otro.nombre}.`;
  const desacuerdos = todosDesacuerdos ? c.desacuerdos : c.desacuerdos.slice(0, 5);

  return (
    <div className="space-y-4">
      {/* Marcador */}
      <section className="bg-white rounded-xl shadow-sm p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-col items-center gap-1 w-20">
            <Avatar nombre={yo.nombre} color="bg-blue-600" />
            <span className="text-sm font-medium">Vos</span>
          </div>
          <div className="text-center min-w-0">
            <div className="text-4xl font-extrabold leading-none">{pct != null ? `${pct}%` : "–"}</div>
            <div className="text-xs text-gray-500 mt-1">{pct != null ? "de afinidad" : "afinidad sin datos"}</div>
          </div>
          <div className="flex flex-col items-center gap-1 w-20">
            <Avatar nombre={otro.nombre} color="bg-red-600" />
            <span className="text-sm font-medium truncate max-w-full">{otro.nombre}</span>
          </div>
        </div>
        <p className="text-sm text-gray-600 text-center mt-3">
          {c.vistasAmbos} películas vistas por los dos · {c.enComun} puntuadas por los dos
        </p>
        {pct == null && (
          <p className="text-xs text-gray-500 text-center mt-1">
            Hace falta que hayan puntuado al menos {MIN_EN_COMUN} películas en común para medir la afinidad.
          </p>
        )}

        {c.enComun > 0 && (
          <div className="mt-4 border-t pt-3">
            <h3 className="text-sm font-semibold">¿Quién es más exigente?</h3>
            <p className="text-xs text-gray-500 mb-2">Promedio en las películas que puntuaron los dos.</p>
            {[
              { nombre: "Vos", valor: c.promedioYo, color: "bg-blue-600" },
              { nombre: otro.nombre, valor: c.promedioOtro, color: "bg-red-600" },
            ].map((f) => (
              <div key={f.nombre} className="flex items-center gap-2 text-sm mt-1.5">
                <span className="w-16 truncate">{f.nombre}</span>
                <div className="flex-1 h-2.5 rounded-full bg-gray-100 overflow-hidden">
                  <div className={`h-full rounded-full ${f.color}`} style={{ width: `${(f.valor / 5) * 100}%` }} />
                </div>
                <span className="w-9 text-right font-semibold">{f.valor.toFixed(1)}</span>
              </div>
            ))}
            <p className="text-sm text-gray-700 mt-2">{exigencia}</p>
          </div>
        )}
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <Tarjeta
          titulo="Donde más discrepan"
          subtitulo="Películas en las que se separan por 2 estrellas o más."
        >
          {c.desacuerdos.length === 0 ? (
            <p className="text-sm text-gray-500">
              {c.enComun ? "No tienen grandes desacuerdos." : "Todavía no puntuaron películas en común."}
            </p>
          ) : (
            <>
              <ul className="divide-y">
                {desacuerdos.map((x) => (
                  <li key={x.movie.id}>
                    <button
                      onClick={() => onOpen(x.movie)}
                      className="w-full min-h-[56px] flex items-center gap-3 py-2 text-left hover:bg-gray-50 rounded-md"
                    >
                      <span className="w-10 shrink-0 aspect-[2/3] rounded overflow-hidden bg-gray-200">
                        {x.movie.poster && <img src={x.movie.poster} alt="" loading="lazy" className="w-full h-full object-cover" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium leading-snug line-clamp-2">{x.movie.titulo}</span>
                        <span className="text-xs text-gray-600 flex flex-wrap gap-x-2">
                          <span>
                            Vos <Votos n={x.yo} />
                          </span>
                          <span>
                            {otro.nombre} <Votos n={x.otro} />
                          </span>
                        </span>
                      </span>
                      <span className="text-xs font-semibold text-red-700 shrink-0">{x.dif} de diferencia</span>
                    </button>
                  </li>
                ))}
              </ul>
              {c.desacuerdos.length > 5 && (
                <button
                  onClick={() => setTodosDesacuerdos((v) => !v)}
                  className="mt-2 min-h-[40px] text-sm font-medium text-blue-700"
                >
                  {todosDesacuerdos ? "Ver menos" : `Ver las ${c.desacuerdos.length}`}
                </button>
              )}
            </>
          )}
        </Tarjeta>

        <Tarjeta titulo="En lo que coinciden" subtitulo="Les pusieron las mismas estrellas.">
          <FilaPosters
            items={c.coincidencias}
            onOpen={onOpen}
            vacio="Todavía no coincidieron en ninguna."
            pie={(x) => (
              <span>
                Los dos: <Votos n={x.yo} />
              </span>
            )}
          />
        </Tarjeta>

        <Tarjeta
          titulo={`Para recomendarle a ${otro.nombre}`}
          subtitulo={`Te encantaron (4 o 5 estrellas) y ${otro.nombre} no las vio.`}
        >
          <FilaPosters items={c.paraElOtro} onOpen={onOpen} vacio={`${otro.nombre} ya vio todo lo que te gustó.`} />
        </Tarjeta>

        <Tarjeta
          titulo={`${otro.nombre} te recomendaría`}
          subtitulo={`Le encantaron a ${otro.nombre} y vos no las viste.`}
        >
          <FilaPosters items={c.paraVos} onOpen={onOpen} vacio="Ya viste todo lo que le gustó." />
        </Tarjeta>
      </div>
    </div>
  );
}
