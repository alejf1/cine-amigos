import { useMemo } from "react";
import { StarIcon } from "@heroicons/react/24/solid";
import Leaderboard from "./Leaderboard";
import MundoCinefilo from "./MundoCinefilo";
import MapaGrupo from "./MapaGrupo";
import MiniPoster from "./MiniPoster";
import { afinidadesDe, duoMasAfin, masPolemicas, exigencia, MIN_EN_COMUN } from "../lib/stats";

function Tarjeta({ titulo, subtitulo, children }) {
  return (
    <section className="bg-white p-4 rounded-xl shadow">
      <h2 className="font-bold">{titulo}</h2>
      {subtitulo && <p className="text-xs text-gray-500 mb-3">{subtitulo}</p>}
      {!subtitulo && <div className="mb-3" />}
      {children}
    </section>
  );
}

export default function GroupView({ users, movies, currentUser, onOpen, onOpenProfile, progresoPaises, onAsegurarPaises }) {
  const vistasGrupo = useMemo(() => movies.filter((m) => m.vistas?.some((v) => v.estado === "vista")), [movies]);
  const mias = useMemo(() => afinidadesDe(currentUser.id, users, movies), [currentUser.id, users, movies]);
  const duo = useMemo(() => duoMasAfin(users, movies), [users, movies]);
  const polemicas = useMemo(() => masPolemicas(movies, 5), [movies]);
  const exig = useMemo(() => exigencia(users, movies), [users, movies]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold">El grupo</h1>
        <p className="text-sm text-gray-500">Cómo vienen todos y en qué coinciden.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="md:col-span-2">
          <MundoCinefilo
            titulo="El mundo en películas"
            subtitulo="De qué países son las películas que vio el grupo. Tocá un país para ver cuáles son."
            movies={vistasGrupo}
            sujeto="vio el grupo"
            onOpen={onOpen}
            progreso={progresoPaises}
            onAsegurar={onAsegurarPaises}
          />
        </div>
        <MapaGrupo users={users} movies={movies} currentUser={currentUser} onOpenProfile={onOpenProfile} />
        <Leaderboard users={users} movies={movies} onOpenProfile={onOpenProfile} />

        <Tarjeta
          titulo="Tu afinidad"
          subtitulo="Qué tan parecido puntuás a cada uno en las películas que vieron los dos."
        >
          <ul className="space-y-3">
            {mias.map(({ usuario, porcentaje, enComun }) => (
              <li key={usuario.id}>
                <div className="flex justify-between text-sm">
                  <button onClick={() => onOpenProfile(usuario.id)} className="font-medium hover:underline">
                    {usuario.nombre}
                  </button>
                  <span className="text-gray-600">
                    {porcentaje === null ? "Pocas en común" : <strong>{porcentaje}%</strong>}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-gray-100 mt-1 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-500 to-purple-500"
                    style={{ width: `${porcentaje ?? 0}%` }}
                  />
                </div>
                <div className="text-[11px] text-gray-400 mt-0.5">
                  {enComun} película{enComun !== 1 ? "s" : ""} en común
                  {porcentaje === null && ` (hacen falta ${MIN_EN_COMUN})`}
                </div>
              </li>
            ))}
          </ul>
          {duo && (
            <p className="mt-4 text-sm bg-purple-50 text-purple-800 rounded-lg px-3 py-2">
              Dúo más afín del grupo: <strong>{duo.a.nombre} y {duo.b.nombre}</strong> ({duo.porcentaje}% en{" "}
              {duo.enComun} películas)
            </p>
          )}
        </Tarjeta>

        <Tarjeta titulo="Las más polémicas" subtitulo="Las películas donde más difirieron los votos.">
          {polemicas.length === 0 ? (
            <p className="text-sm text-gray-500">Por ahora coinciden bastante en todo.</p>
          ) : (
            <ul className="space-y-3">
              {polemicas.map(({ movie, diferencia }) => (
                <li key={movie.id} className="flex gap-3 items-center">
                  <MiniPoster movie={movie} onOpen={onOpen} className="w-12" sinTitulo />
                  <div className="min-w-0 flex-1">
                    <button onClick={() => onOpen(movie)} className="text-sm font-medium text-left line-clamp-1">
                      {movie.titulo}
                    </button>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {movie.ratings.map((r) => (
                        <span
                          key={r.usuario_id}
                          className="text-[11px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-700 flex items-center gap-0.5"
                        >
                          {users.find((u) => u.id === r.usuario_id)?.nombre || "?"} {r.rating}
                          <StarIcon className="w-3 h-3 text-yellow-400" />
                        </span>
                      ))}
                    </div>
                  </div>
                  <span className="text-xs text-gray-400 whitespace-nowrap">±{diferencia}</span>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>

        <Tarjeta titulo="¿Quién es más exigente?" subtitulo="Promedio de estrellas que pone cada uno (mínimo 5 votos).">
          <ul className="space-y-2">
            {exig.map(({ usuario, promedio, cantidad }, i) => (
              <li key={usuario.id} className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2">
                  <span className="w-6 text-gray-400">{i + 1}.</span>
                  <span className="font-medium">{usuario.nombre}</span>
                  {i === 0 && exig.length > 1 && (
                    <span className="text-[11px] px-1.5 py-0.5 rounded bg-red-50 text-red-700">El más exigente</span>
                  )}
                  {i === exig.length - 1 && exig.length > 1 && (
                    <span className="text-[11px] px-1.5 py-0.5 rounded bg-green-50 text-green-700">El más generoso</span>
                  )}
                </span>
                <span className="flex items-center gap-1 text-gray-700">
                  <StarIcon className="w-4 h-4 text-yellow-400" />
                  <strong>{promedio.toFixed(2)}</strong>
                  <span className="text-gray-400 text-xs">({cantidad})</span>
                </span>
              </li>
            ))}
          </ul>
        </Tarjeta>
      </div>
    </div>
  );
}
