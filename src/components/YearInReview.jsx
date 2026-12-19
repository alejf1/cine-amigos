import { useMemo, useState } from "react";
import { StarIcon } from "@heroicons/react/24/solid";
import MiniPoster from "./MiniPoster";
import HistoriasAnio from "./HistoriasAnio";
import { armarHistorias } from "../lib/historias";
import { PlayIcon } from "@heroicons/react/24/solid";
import { aniosConActividad, resumenAnual, promedio, horasDeCine, horasDelGrupo } from "../lib/stats";

function Dato({ valor, etiqueta, clase = "from-blue-600 to-indigo-600" }) {
  return (
    <div className={`rounded-2xl p-4 text-white bg-gradient-to-br ${clase} shadow`}>
      <div className="text-3xl sm:text-4xl font-extrabold leading-none">{valor}</div>
      <div className="text-sm mt-1 text-white">{etiqueta}</div>
    </div>
  );
}

function Bloque({ titulo, children }) {
  return (
    <section className="bg-white rounded-2xl shadow p-4">
      <h3 className="font-bold mb-3">{titulo}</h3>
      {children}
    </section>
  );
}

function Estrellas({ n }) {
  return (
    <span className="inline-flex items-center gap-0.5 text-xs text-gray-600">
      {n} <StarIcon className="w-3.5 h-3.5 text-yellow-400" />
    </span>
  );
}

/** Resumen anual estilo "Wrapped", personal y del grupo. */
export default function YearInReview({ movies, users, currentUser, onOpen }) {
  const anios = useMemo(() => aniosConActividad(movies), [movies]);
  const [anio, setAnio] = useState(() => anios[0] || new Date().getFullYear());
  const r = useMemo(() => resumenAnual(anio, currentUser, users, movies), [anio, currentUser, users, movies]);
  const p = r.personal;
  const misHoras = useMemo(() => horasDeCine(currentUser.id, movies, anio), [currentUser.id, movies, anio]);
  const horasGrupo = useMemo(() => horasDelGrupo(users, movies, anio), [users, movies, anio]);
  const g = r.grupo;
  const [historias, setHistorias] = useState(false);
  const promedioGrupo = useMemo(() => {
    const votos = movies.flatMap((m) => m.ratings || []).filter((x) => new Date(x.created_at).getFullYear() === anio);
    return votos.length ? votos.reduce((s, x) => s + x.rating, 0) / votos.length : null;
  }, [movies, anio]);
  const lista = useMemo(
    () => armarHistorias({ anio, r, usuario: currentUser, misHoras, horasGrupo, promedioGrupo }),
    [anio, r, currentUser, misHoras, horasGrupo, promedioGrupo],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">Tu {anio} en películas</h1>
          <p className="text-sm text-gray-500">Lo que vieron y votaron este año, {currentUser.nombre}.</p>
        </div>
        {anios.length > 1 && (
          <div className="flex gap-2" role="tablist" aria-label="Año">
            {anios.map((a) => (
              <button
                key={a}
                role="tab"
                aria-selected={a === anio}
                onClick={() => setAnio(a)}
                className={`min-h-[40px] px-4 rounded-full text-sm font-medium ${
                  a === anio ? "bg-gray-900 text-white" : "bg-white border border-gray-300 text-gray-700"
                }`}
              >
                {a}
              </button>
            ))}
          </div>
        )}
      </div>

      {(p.votos > 0 || g.votos > 0) && (
        <button
          onClick={() => setHistorias(true)}
          className="w-full min-h-[64px] rounded-2xl bg-gradient-to-r from-red-700 via-fuchsia-800 to-indigo-800 text-white px-4 py-3 flex items-center gap-3 text-left shadow-lg hover:brightness-110"
        >
          <span className="w-11 h-11 rounded-full bg-white/20 flex items-center justify-center shrink-0">
            <PlayIcon className="w-6 h-6" />
          </span>
          <span>
            <span className="block font-bold text-lg leading-tight">Ver tu {anio} en historias</span>
            <span className="block text-sm text-white">{lista.length} pantallas para pasar y compartir</span>
          </span>
        </button>
      )}
      <HistoriasAnio open={historias} onClose={() => setHistorias(false)} historias={lista} anio={anio} />

      {/* Lo personal */}
      {p.votos === 0 && p.subidas === 0 ? (
        <p className="bg-white rounded-xl p-4 text-gray-500 text-sm">
          No tenés votos ni películas cargadas en {anio}.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <Dato valor={p.votos} etiqueta={`película${p.votos !== 1 ? "s" : ""} puntuadas`} />
            <Dato
              valor={p.promedio ? p.promedio.toFixed(1) : "–"}
              etiqueta="estrellas de promedio"
              clase="from-amber-700 to-orange-700"
            />
            <Dato valor={p.subidas} etiqueta={`película${p.subidas !== 1 ? "s" : ""} que subiste`} clase="from-red-600 to-pink-700" />
            <Dato
              valor={p.mesMasActivo ? p.mesMasActivo.mes : "–"}
              etiqueta={p.mesMasActivo ? `tu mes más cinéfilo (${p.mesMasActivo.cantidad})` : "mes más activo"}
              clase="from-emerald-700 to-teal-700"
            />
            <div className="col-span-2 md:col-span-1">
              <Dato valor={`${misHoras} h`} etiqueta="de cine este año" clase="from-sky-700 to-cyan-800" />
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {p.favoritas.length > 0 && (
              <Bloque titulo={p.favoritas.length > 1 ? "Tus favoritas del año" : "Tu favorita del año"}>
                <div className="flex gap-3">
                  {p.favoritas.map(({ movie, rating }) => (
                    <MiniPoster key={movie.id} movie={movie} onOpen={onOpen} className="w-24">
                      <Estrellas n={rating} />
                    </MiniPoster>
                  ))}
                </div>
                {p.peor && p.peor.rating < p.favoritas[0].rating && (
                  <p className="mt-3 text-sm text-gray-600">
                    La que menos te gustó:{" "}
                    <button onClick={() => onOpen(p.peor.movie)} className="font-medium underline decoration-gray-300">
                      {p.peor.movie.titulo}
                    </button>{" "}
                    <Estrellas n={p.peor.rating} />
                  </p>
                )}
              </Bloque>
            )}

            <Bloque titulo="Tus géneros y tu compinche">
              {p.generosTop.length > 0 ? (
                <ol className="space-y-1.5 text-sm mb-4">
                  {p.generosTop.map(({ genero, cantidad }, i) => (
                    <li key={genero} className="flex justify-between">
                      <span>
                        <span className="text-gray-400 mr-2">{i + 1}.</span>
                        <span className="font-medium">{genero}</span>
                      </span>
                      <span className="text-gray-500">{cantidad}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-gray-500 mb-4">Sin géneros registrados.</p>
              )}
              {p.compinche ? (
                <p className="text-sm bg-purple-50 text-purple-800 rounded-lg px-3 py-2">
                  Con quien más coincidiste: <strong>{p.compinche.usuario.nombre}</strong> ({p.compinche.porcentaje}% en{" "}
                  {p.compinche.enComun} películas)
                </p>
              ) : (
                <p className="text-sm text-gray-500">Todavía no hay suficientes películas en común para elegir compinche.</p>
              )}
            </Bloque>
          </div>
        </>
      )}

      {/* Lo del grupo */}
      <h2 className="text-xl font-bold pt-2">El grupo en {anio}</h2>
      <div className="grid grid-cols-2 gap-3">
        <Dato valor={g.cargadas} etiqueta="películas agregadas" clase="from-slate-700 to-slate-900" />
        <Dato valor={g.votos} etiqueta="votos en total" clase="from-violet-600 to-fuchsia-600" />
        <div className="col-span-2">
          <Dato valor={`${horasGrupo} h`} etiqueta="de cine entre todos" clase="from-sky-700 to-cyan-800" />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Bloque titulo="La mejor del año">
          {g.mejor ? (
            <div className="flex gap-3 items-center">
              <MiniPoster movie={g.mejor} onOpen={onOpen} className="w-20" sinTitulo />
              <div className="text-sm">
                <div className="font-semibold">{g.mejor.titulo}</div>
                <Estrellas n={promedio(g.mejor).toFixed(1)} />
                <div className="text-xs text-gray-400">{g.mejor.ratings.length} votos</div>
              </div>
            </div>
          ) : (
            <p className="text-sm text-gray-500">Ninguna película de {anio} tiene 2 votos todavía.</p>
          )}
          {g.peor && (
            <p className="mt-3 text-xs text-gray-500">
              La peor:{" "}
              <button onClick={() => onOpen(g.peor)} className="underline decoration-gray-300">
                {g.peor.titulo}
              </button>{" "}
              ({promedio(g.peor).toFixed(1)})
            </p>
          )}
        </Bloque>

        <Bloque titulo="La que más dividió">
          {g.polemica ? (
            <div className="flex gap-3 items-center">
              <MiniPoster movie={g.polemica.movie} onOpen={onOpen} className="w-20" sinTitulo />
              <div className="text-sm">
                <div className="font-semibold">{g.polemica.movie.titulo}</div>
                <div className="text-xs text-gray-500">
                  Votos de {Math.min(...g.polemica.movie.ratings.map((x) => x.rating))} a{" "}
                  {Math.max(...g.polemica.movie.ratings.map((x) => x.rating))} estrellas
                </div>
              </div>
            </div>
          ) : (
            <p className="text-sm text-gray-500">Este año coincidieron en casi todo.</p>
          )}
        </Bloque>

        <Bloque titulo="Los más activos">
          <div className="text-sm space-y-3">
            <div>
              <div className="text-xs text-gray-500 mb-1">Subieron más películas</div>
              {g.quienSubioMas.slice(0, 3).map((x, i) => (
                <div key={x.usuario.id} className="flex justify-between">
                  <span>{["🥇", "🥈", "🥉"][i]} {x.usuario.nombre}</span>
                  <span className="text-gray-500">{x.cantidad}</span>
                </div>
              ))}
              {g.quienSubioMas.length === 0 && <span className="text-gray-400">Nadie todavía</span>}
            </div>
            <div>
              <div className="text-xs text-gray-500 mb-1">Votaron más</div>
              {g.quienVotoMas.slice(0, 3).map((x, i) => (
                <div key={x.usuario.id} className="flex justify-between">
                  <span>{["🥇", "🥈", "🥉"][i]} {x.usuario.nombre}</span>
                  <span className="text-gray-500">{x.cantidad}</span>
                </div>
              ))}
              {g.quienVotoMas.length === 0 && <span className="text-gray-400">Nadie todavía</span>}
            </div>
          </div>
        </Bloque>
      </div>

      <p className="text-xs text-gray-400">
        Las películas vistas se cuentan por la fecha del primer voto, porque las marcadas como vistas antes de esta
        versión no tienen fecha.
      </p>
    </div>
  );
}
