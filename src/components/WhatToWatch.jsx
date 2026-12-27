import { useMemo, useState } from "react";
import { ArrowPathIcon, CheckIcon, SparklesIcon } from "@heroicons/react/24/outline";
import { StarIcon, BookmarkIcon } from "@heroicons/react/24/solid";
import MiniPoster from "./MiniPoster";
import MovieNight from "./MovieNight";
import Ruleta from "./Ruleta";
import { cumplePlataforma, nombrePlataforma } from "../lib/plataformas";
import ProximosEstrenos from "./ProximosEstrenos";
import { sugerencias } from "../lib/stats";
import { generosDisponibles, generosDe, formatearDuracion } from "../lib/generos";

const DURACIONES = [
  { valor: 0, label: "Sin límite" },
  { valor: 100, label: "Hasta 1 h 40" },
  { valor: 120, label: "Hasta 2 h" },
  { valor: 150, label: "Hasta 2 h 30" },
];

function nombres(lista) {
  if (lista.length <= 1) return lista.join("");
  return `${lista.slice(0, -1).join(", ")} y ${lista[lista.length - 1]}`;
}

/** "¿Qué vemos hoy?": propone películas que nadie de los elegidos vio. */
export default function WhatToWatch({
  movies,
  users,
  currentUser,
  userNames,
  onOpen,
  onAddFromTmdb,
  disponibilidad,
  onUsarDisponibilidad,
}) {
  const [elegidos, setElegidos] = useState(currentUser ? [currentUser.id] : []);
  const [genero, setGenero] = useState("");
  const [duracionMax, setDuracionMax] = useState(0);
  const [indice, setIndice] = useState(0);
  const [ruleta, setRuleta] = useState(false);
  const [donde, setDonde] = useState(""); // "" | "grupo" | "gratis"

  // Plataformas de los que van a ver la película (alcanza con que una persona la tenga)
  const plataformasGrupo = useMemo(
    () => [...new Set(users.filter((u) => elegidos.includes(u.id)).flatMap((u) => u.plataformas || []))],
    [users, elegidos],
  );
  const mapa = disponibilidad?.mapa || {};
  const disponible = donde
    ? (m) => cumplePlataforma(mapa[m.id], donde === "gratis" ? "gratis" : "mias", plataformasGrupo)
    : null;

  const generos = useMemo(() => generosDisponibles(movies), [movies]);
  const lista = useMemo(
    () => sugerencias(movies, elegidos, { genero, duracionMax, disponible }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `disponible` depende de donde, mapa y plataformasGrupo
    [movies, elegidos, genero, duracionMax, donde, mapa, plataformasGrupo],
  );

  const actual = lista.length ? lista[indice % lista.length] : null;
  const otras = lista.filter((x) => x !== actual).slice(0, 8);

  function cambiarFiltro(fn) {
    fn();
    setIndice(0);
  }

  function alternar(id) {
    cambiarFiltro(() =>
      setElegidos((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])),
    );
  }

  function alAzar() {
    if (lista.length < 2) return;
    // Entre las 10 mejor ubicadas, para que siga siendo una buena opción
    const tope = Math.min(10, lista.length);
    let nuevo = indice;
    while (nuevo === indice) nuevo = Math.floor(Math.random() * tope);
    setIndice(nuevo);
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold">¿Qué vemos hoy?</h1>
        <p className="text-sm text-gray-500">
          Elegí quiénes van a mirar y te propongo películas que ninguno vio.
        </p>
      </div>

      <section className="bg-white rounded-xl shadow-sm p-4 space-y-4">
        <div>
          <h2 className="text-sm font-semibold mb-2">¿Quiénes miran?</h2>
          <div className="flex flex-wrap gap-2">
            {users.map((u) => {
              const activo = elegidos.includes(u.id);
              return (
                <button
                  key={u.id}
                  onClick={() => alternar(u.id)}
                  aria-pressed={activo}
                  className={`min-h-[44px] px-4 rounded-full text-sm font-medium flex items-center gap-1.5 border transition ${
                    activo ? "bg-blue-600 text-white border-blue-600" : "bg-white text-gray-700 border-gray-300"
                  }`}
                >
                  {activo && <CheckIcon className="w-4 h-4" />}
                  {u.nombre}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 md:flex md:gap-3">
          <select
            value={genero}
            onChange={(e) => cambiarFiltro(() => setGenero(e.target.value))}
            className="min-h-[44px] rounded-lg border border-gray-300 bg-white px-3 text-base sm:text-sm md:w-56"
            aria-label="Género"
          >
            <option value="">Género: todos</option>
            {generos.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>
          <select
            value={duracionMax}
            onChange={(e) => cambiarFiltro(() => setDuracionMax(Number(e.target.value)))}
            className="min-h-[44px] rounded-lg border border-gray-300 bg-white px-3 text-base sm:text-sm md:w-56"
            aria-label="Duración máxima"
          >
            {DURACIONES.map((d) => (
              <option key={d.valor} value={d.valor}>{d.label}</option>
            ))}
          </select>
          <select
            value={donde}
            onChange={(e) => {
              const v = e.target.value;
              if (v) onUsarDisponibilidad?.();
              cambiarFiltro(() => setDonde(v));
            }}
            className="col-span-2 min-h-[44px] rounded-lg border border-gray-300 bg-white px-3 text-base sm:text-sm md:w-64"
            aria-label="Dónde verla"
          >
            <option value="">Dónde: en cualquier lado</option>
            <option value="grupo" disabled={!plataformasGrupo.length}>
              {plataformasGrupo.length ? "En nuestras plataformas" : "En nuestras plataformas (nadie eligió las suyas)"}
            </option>
            <option value="gratis">Gratis</option>
          </select>
        </div>
        {donde && disponibilidad?.progreso && (
          <p className="text-sm text-blue-700 bg-blue-50 rounded-lg px-3 py-2" role="status">
            Revisando plataformas… {disponibilidad.progreso.hechas} de {disponibilidad.progreso.total}
          </p>
        )}
        {donde === "grupo" && plataformasGrupo.length > 0 && (
          <p className="text-xs text-gray-600">
            Disponibles en: {plataformasGrupo.map(nombrePlataforma).join(", ")} (o gratis).
          </p>
        )}
      </section>

      <MovieNight
        movies={movies}
        users={users}
        currentUser={currentUser}
        userNames={userNames}
        candidatas={lista}
        onOpen={onOpen}
      />

      {elegidos.length === 0 ? (
        <p className="text-center text-gray-500 py-8">Elegí al menos una persona.</p>
      ) : !actual ? (
        <p className="text-center text-gray-500 py-8">
          No hay películas que ninguno de ustedes haya visto con esos filtros. Probá con otro género o duración.
        </p>
      ) : (
        <>
          <section className="bg-white rounded-2xl shadow-md overflow-hidden">
            <div className="flex gap-4 p-4 sm:p-0 sm:gap-0">
              <button
                onClick={() => onOpen(actual.movie)}
                className="w-28 sm:w-56 shrink-0 self-start bg-gray-200 aspect-[2/3] overflow-hidden rounded-lg sm:rounded-none shadow sm:shadow-none"
                aria-label={`Abrir ficha de ${actual.movie.titulo}`}
              >
                {actual.movie.poster && <img src={actual.movie.poster} alt="" className="w-full h-full object-cover" />}
              </button>
              <div className="sm:p-5 flex flex-col gap-3 flex-1 min-w-0">
                <div>
                  <div className="text-xs uppercase tracking-wide text-blue-600 font-semibold">Te proponemos</div>
                  <h2 className="text-xl sm:text-2xl font-bold leading-tight">{actual.movie.titulo}</h2>
                  <p className="text-sm text-gray-500">
                    {[actual.movie.anio, formatearDuracion(actual.movie.duracion), generosDe(actual.movie).slice(0, 2).join(", ")]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <ul className="space-y-1.5 text-sm">
                  {actual.quieren.length > 0 && (
                    <li className="flex items-center gap-2 text-blue-700">
                      <BookmarkIcon className="w-4 h-4 shrink-0" />
                      {actual.quieren.length === elegidos.length && elegidos.length > 1
                        ? "Todos la quieren ver"
                        : `${nombres(actual.quieren.map((id) => userNames[id]))} la ${actual.quieren.length > 1 ? "quieren" : "quiere"} ver`}
                    </li>
                  )}
                  {actual.votos > 0 ? (
                    <li className="flex items-center gap-2 text-gray-700">
                      <StarIcon className="w-4 h-4 shrink-0 text-yellow-400" />
                      {actual.promedio.toFixed(1)} de promedio entre quienes la vieron ({actual.votos})
                    </li>
                  ) : (
                    <li className="text-gray-500">Nadie del grupo la vio todavía.</li>
                  )}
                  {actual.movie.agregado_por && (
                    <li className="text-gray-500">La subió {userNames[actual.movie.agregado_por]}</li>
                  )}
                </ul>
                <div className="mt-auto grid grid-cols-2 gap-2">
                  <button
                    onClick={() => onOpen(actual.movie)}
                    className="min-h-[44px] rounded-md bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
                  >
                    Ver ficha
                  </button>
                  <button
                    onClick={alAzar}
                    disabled={lista.length < 2}
                    className="min-h-[44px] rounded-md bg-gray-100 text-gray-800 text-sm font-medium hover:bg-gray-200 flex items-center justify-center gap-1.5 disabled:opacity-40"
                  >
                    <ArrowPathIcon className="w-4 h-4" /> Otra
                  </button>
                  {lista.length >= 3 && (
                    <button
                      onClick={() => setRuleta(true)}
                      className="col-span-2 min-h-[44px] rounded-md border-2 border-red-600 text-red-700 text-sm font-semibold hover:bg-red-50 dark:hover:bg-[#3b1023] flex items-center justify-center gap-1.5"
                    >
                      <SparklesIcon className="w-5 h-5" /> Que decida la ruleta
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>

          {otras.length > 0 && (
            <section>
              <h2 className="text-sm font-semibold mb-2">
                Otras opciones <span className="text-gray-400 font-normal">· {lista.length} en total</span>
              </h2>
              <div className="-mx-4 px-4 md:mx-0 md:px-0 overflow-x-auto no-scrollbar">
                <div className="flex gap-3 md:grid md:grid-cols-8">
                  {otras.map((x) => (
                    <MiniPoster key={x.movie.id} movie={x.movie} onOpen={onOpen} className="w-24 md:w-auto">
                      {x.quieren.length > 0 && (
                        <div className="text-[11px] text-blue-600 flex items-center gap-0.5">
                          <BookmarkIcon className="w-3 h-3" /> {x.quieren.length}
                        </div>
                      )}
                    </MiniPoster>
                  ))}
                </div>
              </div>
            </section>
          )}
        </>
      )}

      {onAddFromTmdb && <ProximosEstrenos movies={movies} onAdd={onAddFromTmdb} />}

      <Ruleta
        open={ruleta}
        onClose={() => setRuleta(false)}
        candidatas={lista.slice(0, 12)}
        onOpen={(m) => {
          setRuleta(false);
          onOpen(m);
        }}
      />
    </div>
  );
}
