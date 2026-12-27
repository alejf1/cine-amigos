import { useEffect, useMemo, useState } from "react";
import { ArrowLeftIcon } from "@heroicons/react/24/outline";
import { StarIcon } from "@heroicons/react/24/solid";
import MiniPoster from "./MiniPoster";
import CaraACara from "./CaraACara";
import MundoCinefilo from "./MundoCinefilo";
import { supabase } from "../supabaseClient";
import { vio, perfil, afinidad, afinidadesDe, leEncantaronYNoViste, diario, MIN_EN_COMUN } from "../lib/stats";

const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

function Dato({ valor, etiqueta }) {
  return (
    <div className="bg-white rounded-xl shadow-sm p-3">
      <div className="text-2xl font-extrabold leading-none">{valor}</div>
      <div className="text-xs text-gray-500 mt-1">{etiqueta}</div>
    </div>
  );
}

function Bloque({ titulo, subtitulo, children }) {
  return (
    <section className="bg-white rounded-xl shadow-sm p-4 min-w-0">
      <h2 className="font-bold">{titulo}</h2>
      {subtitulo && <p className="text-xs text-gray-500">{subtitulo}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

function FilaPosters({ movies, onOpen, vacio }) {
  if (!movies.length) return <p className="text-sm text-gray-500">{vacio}</p>;
  return (
    <div className="-mx-4 px-4 overflow-x-auto no-scrollbar">
      <div className="flex gap-3">
        {movies.slice(0, 15).map((m) => (
          <MiniPoster key={m.id} movie={m} onOpen={onOpen} className="w-24" />
        ))}
      </div>
    </div>
  );
}

function Estrellas({ n }) {
  if (!n) return <span className="text-xs text-gray-500">Sin votar</span>;
  return (
    <span className="inline-flex items-center gap-0.5 text-sm font-medium text-gray-700" aria-label={`${n} estrellas`}>
      {n} <StarIcon className="w-4 h-4 text-yellow-400" />
    </span>
  );
}

/** Perfil de una persona del grupo: resumen y diario de películas. */
export default function Profile({ user, users, movies, currentUser, onOpen, onClose, onOpenProfile, progresoPaises, onAsegurarPaises }) {
  const [pestania, setPestania] = useState("resumen");
  const [comentarios, setComentarios] = useState([]);
  const [mostrarSinFecha, setMostrarSinFecha] = useState(false);
  const [limite, setLimite] = useState(40);
  const esYo = user.id === currentUser.id;

  const datos = useMemo(() => perfil(user.id, users, movies), [user.id, users, movies]);
  const dia = useMemo(() => diario(user.id, movies), [user.id, movies]);
  const conVos = useMemo(() => (esYo ? null : afinidad(movies, user.id, currentUser.id)), [esYo, movies, user.id, currentUser.id]);
  const paraVos = useMemo(
    () => (esYo ? [] : leEncantaronYNoViste(user.id, currentUser.id, movies)),
    [esYo, user.id, currentUser.id, movies],
  );
  const afinidades = useMemo(() => (esYo ? afinidadesDe(user.id, users, movies) : []), [esYo, user.id, users, movies]);
  const vistas = useMemo(() => movies.filter((m) => vio(m, user.id)), [movies, user.id]);
  const porId = useMemo(() => Object.fromEntries(movies.map((m) => [m.id, m])), [movies]);

  // Comentarios de esta persona (para "Últimos comentarios" y el diario)
  useEffect(() => {
    let cancelado = false;
    supabase
      .from("comentarios")
      .select("id, texto, spoiler, created_at, pelicula_id")
      .eq("usuario_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100)
      .then(({ data }) => !cancelado && setComentarios(data || []));
    return () => {
      cancelado = true;
    };
  }, [user.id]);

  const comentarioDe = useMemo(() => {
    const mapa = {};
    comentarios.forEach((c) => (mapa[c.pelicula_id] ??= c)); // el más reciente
    return mapa;
  }, [comentarios]);

  // Diario agrupado por mes
  const porMes = useMemo(() => {
    const grupos = [];
    dia.conFecha.slice(0, limite).forEach((e) => {
      const d = new Date(e.fecha);
      const clave = `${MESES[d.getMonth()]} ${d.getFullYear()}`;
      if (!grupos.length || grupos[grupos.length - 1].clave !== clave) grupos.push({ clave, entradas: [] });
      grupos[grupos.length - 1].entradas.push(e);
    });
    return grupos;
  }, [dia, limite]);

  function Entrada({ e, conFecha = true }) {
    const c = comentarioDe[e.movie.id];
    return (
      <li>
        <button onClick={() => onOpen(e.movie)} className="w-full flex gap-3 items-start text-left py-2">
          {conFecha && (
            <span className="w-8 shrink-0 text-center">
              <span className="block text-lg font-bold leading-none">{new Date(e.fecha).getDate()}</span>
            </span>
          )}
          <span className="w-10 shrink-0 aspect-[2/3] rounded overflow-hidden bg-gray-200">
            {e.movie.poster && <img src={e.movie.poster} alt="" loading="lazy" className="w-full h-full object-cover" />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium leading-snug">{e.movie.titulo}</span>
            <Estrellas n={e.rating} />
            {c && (
              <span className="block text-xs text-gray-600 mt-0.5 line-clamp-2">
                {c.spoiler && !esYo ? "💬 Comentario con spoilers" : `💬 ${c.texto}`}
              </span>
            )}
          </span>
        </button>
      </li>
    );
  }

  return (
    <div className="space-y-4">
      <button
        onClick={onClose}
        className="min-h-[44px] -ml-2 px-2 flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900"
      >
        <ArrowLeftIcon className="w-5 h-5" /> Volver
      </button>

      <header className="flex items-center gap-4">
        <span className="w-16 h-16 rounded-full bg-blue-600 text-white text-2xl font-bold flex items-center justify-center shrink-0">
          {user.nombre.charAt(0).toUpperCase()}
        </span>
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">{user.nombre}</h1>
          <p className="text-sm text-gray-500">
            {esYo
              ? "Tu perfil"
              : conVos?.porcentaje != null
                ? `Coinciden un ${conVos.porcentaje}% en ${conVos.enComun} películas`
                : `${conVos?.enComun || 0} películas en común con vos`}
          </p>
        </div>
      </header>

      <div
        className={`grid ${esYo ? "grid-cols-2" : "grid-cols-3"} gap-1 sm:gap-2 p-1 bg-gray-100 rounded-lg`}
        role="tablist"
        aria-label="Secciones del perfil"
      >
        {[
          { id: "resumen", label: "Resumen" },
          { id: "diario", label: `Diario (${dia.conFecha.length + dia.sinFecha.length})` },
          ...(esYo ? [] : [{ id: "cara", label: "Cara a cara" }]),
        ].map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={pestania === t.id}
            onClick={() => setPestania(t.id)}
            className={`min-h-[40px] rounded-md text-sm font-medium transition ${
              pestania === t.id ? "bg-white shadow-sm text-gray-900" : "text-gray-600"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {pestania === "cara" && !esYo ? (
        <CaraACara yo={currentUser} otro={user} movies={movies} onOpen={onOpen} />
      ) : pestania === "resumen" ? (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Dato valor={datos.vistas} etiqueta="películas vistas" />
            <Dato
              valor={datos.promedio ? datos.promedio.toFixed(1) : "–"}
              etiqueta={`promedio en ${datos.puntuadas} votos`}
            />
            <Dato valor={`${datos.horas} h`} etiqueta="de cine en total" />
            <Dato valor={datos.subidas} etiqueta={esYo ? "películas que subiste" : "películas que subió"} />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Bloque
              titulo={esYo ? "Tus favoritas" : "Sus favoritas"}
              subtitulo={`Las que ${esYo ? "puntuaste" : "puntuó"} con 5 estrellas, de la más reciente a la más vieja.`}
            >
              <FilaPosters
                movies={datos.favoritas}
                onOpen={onOpen}
                vacio={esYo ? "Todavía no le pusiste 5 estrellas a ninguna." : "Todavía no le puso 5 estrellas a ninguna."}
              />
            </Bloque>

            {esYo ? (
              <Bloque titulo="Tu afinidad" subtitulo="Tocá un nombre para ver su perfil.">
                <ul className="space-y-1">
                  {afinidades.map(({ usuario, porcentaje, enComun }) => (
                    <li key={usuario.id}>
                      <button
                        onClick={() => onOpenProfile(usuario.id)}
                        className="w-full min-h-[44px] flex items-center justify-between text-sm hover:bg-gray-100 rounded-md px-2"
                      >
                        <span className="font-medium">{usuario.nombre}</span>
                        <span className="text-gray-600">
                          {porcentaje === null ? `Pocas en común (${enComun}/${MIN_EN_COMUN})` : `${porcentaje}% · ${enComun} en común`}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </Bloque>
            ) : (
              <Bloque
                titulo={`Le encantaron y no viste`}
                subtitulo={`Películas a las que ${user.nombre} le puso 4 o 5 estrellas.`}
              >
                <FilaPosters movies={paraVos} onOpen={onOpen} vacio="Ya viste todo lo que le gustó." />
              </Bloque>
            )}

            <Bloque titulo={esYo ? "Géneros que más mirás" : "Géneros que más mira"}>
              {datos.generos.length === 0 ? (
                <p className="text-sm text-gray-500">Sin datos todavía.</p>
              ) : (
                <ul className="space-y-2">
                  {datos.generos.map(({ genero, cantidad }) => (
                    <li key={genero}>
                      <div className="flex justify-between text-sm">
                        <span className="font-medium">{genero}</span>
                        <span className="text-gray-500">{cantidad}</span>
                      </div>
                      <div className="h-2 rounded-full bg-gray-100 mt-1 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-blue-600"
                          style={{ width: `${(cantidad / datos.generos[0].cantidad) * 100}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Bloque>

            <div className="md:col-span-2">
              <MundoCinefilo
                titulo={esYo ? "Tu mapa cinéfilo" : `El mapa cinéfilo de ${user.nombre}`}
                subtitulo="De qué países son las películas vistas. Tocá un país para ver cuáles son."
                movies={vistas}
                sujeto={esYo ? "viste" : "vio"}
                onOpen={onOpen}
                progreso={progresoPaises}
                onAsegurar={onAsegurarPaises}
              />
            </div>

            <Bloque titulo="Últimos comentarios">
              {comentarios.length === 0 ? (
                <p className="text-sm text-gray-500">{esYo ? "Todavía no comentaste ninguna película." : "Todavía no comentó ninguna película."}</p>
              ) : (
                <ul className="divide-y">
                  {comentarios.slice(0, 5).map((c) => {
                    const m = porId[c.pelicula_id];
                    if (!m) return null;
                    return (
                      <li key={c.id}>
                        <button onClick={() => onOpen(m)} className="w-full text-left py-2">
                          <span className="block text-sm font-medium">{m.titulo}</span>
                          <span className="block text-sm text-gray-600 line-clamp-2">
                            {c.spoiler && !esYo ? "Tiene spoilers. Abrí la ficha para leerlo." : c.texto}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Bloque>
          </div>
        </>
      ) : (
        <div className="space-y-4">
          {porMes.length === 0 && dia.sinFecha.length === 0 && (
            <p className="text-sm text-gray-500">Todavía no marcó ninguna película como vista.</p>
          )}
          {porMes.map((g) => (
            <section key={g.clave} className="bg-white rounded-xl shadow-sm px-4 py-2">
              <h2 className="text-sm font-bold text-gray-700 pt-2">{g.clave}</h2>
              <ul className="divide-y">
                {g.entradas.map((e) => (
                  <Entrada key={e.movie.id} e={e} />
                ))}
              </ul>
            </section>
          ))}
          {dia.conFecha.length > limite && (
            <button
              onClick={() => setLimite((n) => n + 40)}
              className="w-full min-h-[44px] rounded-md bg-gray-100 text-sm font-medium text-gray-700 hover:bg-gray-200"
            >
              Mostrar más
            </button>
          )}
          {dia.sinFecha.length > 0 && (
            <section className="bg-white rounded-xl shadow-sm px-4 py-3">
              <button
                onClick={() => setMostrarSinFecha((v) => !v)}
                className="w-full min-h-[44px] flex justify-between items-center text-left"
                aria-expanded={mostrarSinFecha}
              >
                <span>
                  <span className="block text-sm font-bold text-gray-700">Vistas antes del diario ({dia.sinFecha.length})</span>
                  <span className="block text-xs text-gray-500">Se marcaron cuando la app todavía no guardaba fechas.</span>
                </span>
                <span className="text-sm text-blue-700 shrink-0 ml-2">{mostrarSinFecha ? "Ocultar" : "Ver"}</span>
              </button>
              {mostrarSinFecha && (
                <ul className="divide-y mt-1">
                  {dia.sinFecha.map((e) => (
                    <Entrada key={e.movie.id} e={e} conFecha={false} />
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
