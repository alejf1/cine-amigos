import { useEffect, useMemo, useRef, useState } from "react";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import {
  XMarkIcon,
  ArrowLeftIcon,
  MagnifyingGlassIcon,
  ChevronRightIcon,
  CheckIcon,
  EyeIcon,
  EyeSlashIcon,
  BookmarkIcon,
  PencilSquareIcon,
  UserIcon,
} from "@heroicons/react/24/outline";
import StarRating from "./StarRating";
import DondeVerla from "./DondeVerla";
import Trailer from "./Trailer";
import { buscarPeliculas, armarPelicula, partesDeSaga, buscarCargada, peliculasDePersona } from "../lib/tmdb";
import { formatearDuracion } from "../lib/generos";

const GENEROS = ["Acción", "Animación", "Aventura", "Bélica", "Ciencia ficción", "Comedia", "Crimen", "Documental", "Drama", "Familia", "Fantasía", "Historia", "Misterio", "Música", "Romance", "Suspenso", "Terror", "Western"];

const fechaLarga = (iso) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("es-AR", { day: "numeric", month: "long", year: "numeric" });

const VACIO_MANUAL = { titulo: "", anio: "", genero: "", director: "", duracion: "", poster: "", sinopsis: "" };

/** "¿La viste?": La vi / No la vi / Quiero verla */
function EstadoVista({ valor, onChange }) {
  const opciones = [
    { id: "vista", label: "La vi", Icon: EyeIcon, activo: "bg-green-700 text-white border-green-700" },
    { id: "no", label: "No la vi", Icon: EyeSlashIcon, activo: "bg-gray-800 text-white border-gray-800" },
    { id: "quiero", label: "Quiero verla", Icon: BookmarkIcon, activo: "bg-blue-600 text-white border-blue-600" },
  ];
  return (
    <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="¿La viste?">
      {opciones.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={valor === o.id}
          onClick={() => onChange(o.id)}
          className={`min-h-[48px] rounded-md border text-sm font-medium flex flex-col sm:flex-row items-center justify-center gap-1 ${
            valor === o.id ? o.activo : "bg-white border-gray-300 text-gray-700"
          }`}
        >
          <o.Icon className="w-5 h-5" /> {o.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Agregar una película: buscar → confirmar (con lo que trae TMDB) → listo.
 * En el celular ocupa toda la pantalla; en la computadora es una ventana centrada.
 */
export default function AddMovieSheet({
  open,
  onClose,
  movies,
  userNames,
  currentUser,
  addMovie,
  updateRating,
  setWatchlist,
  onAdded,
  onOpenExisting,
  inicialTmdbId = null, // si viene, arranca directamente en esa película
  inicialEstado = "vista",
  inicialTexto = "", // para abrir con una búsqueda ya escrita
}) {
  const [paso, setPaso] = useState("buscar"); // buscar | confirmar | manual
  const [texto, setTexto] = useState("");
  const [resultados, setResultados] = useState([]);
  const [personas, setPersonas] = useState([]);
  const [persona, setPersona] = useState(null); // { id, nombre, peliculas, cargando, error }
  const [buscando, setBuscando] = useState(false);
  const [error, setError] = useState("");
  const [detalle, setDetalle] = useState(null);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);
  const [estado, setEstado] = useState("vista");
  const [rating, setRating] = useState(0);
  const [partes, setPartes] = useState([]);
  const [disponibilidad, setDisponibilidad] = useState(null);
  const [extras, setExtras] = useState([]); // partes de la saga elegidas para sumar
  const [guardando, setGuardando] = useState("");
  const [manual, setManual] = useState(VACIO_MANUAL);
  const consulta = useRef(0);
  const inputRef = useRef(null);

  // Al abrir, empieza de cero
  useEffect(() => {
    if (!open) return;
    setPaso("buscar");
    setTexto(inicialTexto);
    setResultados([]);
    setPersonas([]);
    setPersona(null);
    setError("");
    setDetalle(null);
    setGuardando("");
    setManual(VACIO_MANUAL);
    if (inicialTmdbId) elegir({ id: inicialTmdbId });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sólo al abrir
  }, [open, inicialTmdbId, inicialTexto]);

  // Cursor directo en la búsqueda (Headless UI no lo hace en pantallas táctiles)
  useEffect(() => {
    if (!open || paso !== "buscar") return;
    const t = setTimeout(() => inputRef.current?.focus(), 60);
    return () => clearTimeout(t);
  }, [open, paso]);

  // Búsqueda con una pausa de 350 ms; sólo vale la respuesta de la última consulta
  useEffect(() => {
    if (paso !== "buscar") return;
    const q = texto.trim();
    setPersona(null);
    if (q.length < 2) {
      setResultados([]);
      setPersonas([]);
      setBuscando(false);
      return;
    }
    const n = ++consulta.current;
    setBuscando(true);
    const t = setTimeout(async () => {
      try {
        const r = await buscarPeliculas(q);
        if (n === consulta.current) {
          setResultados(r.peliculas);
          setPersonas(r.personas);
          setError("");
        }
      } catch {
        if (n === consulta.current) setError("No pudimos buscar en TMDB. Revisá la conexión o cargala a mano.");
      } finally {
        if (n === consulta.current) setBuscando(false);
      }
    }, 350);
    return () => clearTimeout(t);
  }, [texto, paso]);

  async function verPersona(p) {
    setPersona({ ...p, peliculas: [], cargando: true });
    try {
      const pelis = await peliculasDePersona(p.id);
      setPersona((act) => (act?.id === p.id ? { ...act, peliculas: pelis, cargando: false } : act));
    } catch {
      setPersona((act) => (act?.id === p.id ? { ...act, cargando: false, error: true } : act));
    }
  }

  const cargadaDe = (r) => buscarCargada(movies, { titulo: r.titulo, tituloOriginal: r.tituloOriginal, anio: r.anio });

  async function elegir(r) {
    setPaso("confirmar");
    setDetalle(null);
    setDisponibilidad(null);
    setPartes([]);
    setExtras([]);
    setEstado(inicialEstado);
    setRating(0);
    setError("");
    setCargandoDetalle(true);
    try {
      const d = await armarPelicula(r.id);
      setDetalle(d);
      if (!d.estrenada) setEstado("quiero"); // no se puede haber visto algo que no salió
      if (d.coleccion) {
        partesDeSaga(d.coleccion.id)
          .then((ps) => setPartes(ps.filter((p) => p.id !== d.tmdbId)))
          .catch(() => setPartes([]));
      }
    } catch {
      setError("No pudimos traer los datos de esta película. Probá de nuevo o cargala a mano.");
    }
    setCargandoDetalle(false);
  }

  const yaEsta = useMemo(
    () => (detalle ? buscarCargada(movies, { titulo: detalle.titulo, tituloOriginal: detalle.titulo_original, anio: detalle.anio }) : null),
    [detalle, movies],
  );
  const partesFaltantes = partes.filter((p) => !cargadaDe(p));

  async function guardar(datos) {
    const vistaEstado = estado === "vista" ? "vista" : "no vista";
    setGuardando("Agregando…");
    const res = await addMovie({ ...datos, vistaEstado });
    if (res?.duplicate) {
      setGuardando("");
      setError(res.mensaje);
      return;
    }
    if (!res?.ok) {
      setGuardando("");
      setError("No se pudo agregar la película. Probá de nuevo.");
      return;
    }
    if (estado === "vista" && rating) await updateRating(res.id, currentUser.id, rating);
    if (estado === "quiero") await setWatchlist(res.id, true);

    // Partes de la saga elegidas para sumar también
    let fallidas = 0;
    for (let i = 0; i < extras.length; i++) {
      setGuardando(`Sumando la saga (${i + 1} de ${extras.length})…`);
      try {
        const d = await armarPelicula(extras[i]);
        // Si TMDB no la marca como parte de la colección, igual va a la misma saga
        const r = await addMovie({ ...d, coleccion: d.coleccion || detalle.coleccion, vistaEstado: null });
        if (!r?.ok && !r?.duplicate) fallidas++;
      } catch {
        fallidas++;
      }
    }
    if (fallidas) alert(`No se pudieron sumar ${fallidas} película${fallidas > 1 ? "s" : ""} de la saga.`);
    setGuardando("");
    onAdded(res.id, disponibilidad?.tmdbId === datos.tmdbId ? disponibilidad : null);
  }

  function guardarManual(e) {
    e.preventDefault();
    if (!manual.titulo.trim() || !manual.genero) return;
    guardar({
      titulo: manual.titulo.trim(),
      titulo_original: null,
      anio: manual.anio ? parseInt(manual.anio) : null,
      genero: manual.genero,
      director: manual.director.trim() || "Desconocido",
      duracion: manual.duracion ? parseInt(manual.duracion) : 0,
      poster: manual.poster.trim(),
      sinopsis: manual.sinopsis.trim() || "Sin sinopsis disponible.",
      coleccion: null,
    });
  }

  // Una película en la lista de resultados
  const fila = (r) => {
    const ya = cargadaDe(r);
    return (
      <li key={r.id}>
        <button
          onClick={() => elegir(r)}
          className="w-full min-h-[72px] flex items-start gap-3 px-4 py-2.5 text-left hover:bg-gray-50"
        >
          <span className="w-12 shrink-0 aspect-[2/3] rounded overflow-hidden bg-gray-200">
            {r.poster && <img src={r.poster} alt="" loading="lazy" className="w-full h-full object-cover" />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold leading-snug">{r.titulo}</span>
            <span className="block text-xs text-gray-500 truncate">
              {[r.tituloOriginal !== r.titulo ? r.tituloOriginal : null, r.anio, r.rol].filter(Boolean).join(" · ")}
            </span>
            {r.resumen && <span className="block text-xs text-gray-600 mt-0.5 line-clamp-2">{r.resumen}</span>}
            {ya && (
              <span className="inline-block mt-1 text-[11px] font-medium px-1.5 py-0.5 rounded bg-amber-50 text-amber-700">
                Ya está cargada{ya.agregado_por ? ` (la subió ${userNames[ya.agregado_por] || "alguien"})` : ""}
              </span>
            )}
          </span>
          <ChevronRightIcon className="w-5 h-5 text-gray-400 shrink-0 self-center" />
        </button>
      </li>
    );
  };

  const campo = "w-full min-h-[44px] rounded-lg border border-gray-300 bg-white px-3 text-base sm:text-sm focus:border-blue-500 focus:outline-none";

  return (
    <Dialog open={open} onClose={() => !guardando && onClose()} className="relative z-50">
      <DialogBackdrop transition className="fixed inset-0 bg-black/50 transition-opacity duration-200 data-[closed]:opacity-0" />
      <div className="fixed inset-0 flex items-end md:items-center justify-center md:p-6">
        <DialogPanel
          transition
          className="w-full md:max-w-xl h-[94dvh] md:h-[min(720px,90vh)] bg-white rounded-t-2xl md:rounded-2xl shadow-xl flex flex-col overflow-hidden transition duration-200 ease-out data-[closed]:translate-y-8 data-[closed]:opacity-0 md:data-[closed]:translate-y-0 md:data-[closed]:scale-95"
        >
          {/* Encabezado */}
          <div className="flex items-center gap-1 border-b px-2 py-2 min-h-[56px]">
            {paso !== "buscar" ? (
              <button
                onClick={() => {
                  setPaso("buscar");
                  setError("");
                }}
                disabled={!!guardando}
                className="w-11 h-11 rounded-full flex items-center justify-center text-gray-600 hover:bg-gray-100"
                aria-label="Volver a buscar"
              >
                <ArrowLeftIcon className="w-6 h-6" />
              </button>
            ) : (
              <span className="w-11" />
            )}
            <DialogTitle className="flex-1 text-center font-bold">
              {paso === "manual" ? "Cargar a mano" : "Agregar película"}
            </DialogTitle>
            <button
              onClick={onClose}
              disabled={!!guardando}
              className="w-11 h-11 rounded-full flex items-center justify-center text-gray-500 hover:bg-gray-100"
              aria-label="Cerrar"
            >
              <XMarkIcon className="w-6 h-6" />
            </button>
          </div>

          {/* ---------- Paso 1: buscar ---------- */}
          {paso === "buscar" && (
            <div className="flex-1 overflow-y-auto overscroll-contain">
              <div className="p-4 sticky top-0 bg-white z-10">
                <div className="relative">
                  <MagnifyingGlassIcon className="w-5 h-5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={inputRef}
                    data-autofocus
                    type="search"
                    inputMode="search"
                    autoComplete="off"
                    value={texto}
                    onChange={(e) => setTexto(e.target.value)}
                    placeholder="Título, parte del título, director o actor…"
                    className={`${campo} pl-10`}
                    aria-label="Buscar película en TMDB"
                  />
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  {buscando
                    ? "Buscando…"
                    : "No hace falta el nombre exacto: sirve una parte, con errores o con el año (ej.: «señor anillos 2003»)."}
                </p>
              </div>

              {error && <p className="mx-4 mb-3 text-sm text-red-700 bg-red-50 rounded-lg px-3 py-2">{error}</p>}

              {/* ¿Escribiste un director o un actor? */}
              {!persona && personas.length > 0 && (
                <div className="px-4 pb-3 space-y-2">
                  {personas.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => verPersona(p)}
                      className="w-full min-h-[56px] flex items-center gap-3 rounded-xl border border-gray-200 px-3 py-2 text-left hover:bg-gray-50"
                    >
                      <span className="w-10 h-10 rounded-full bg-gray-100 text-gray-600 flex items-center justify-center shrink-0">
                        <UserIcon className="w-5 h-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold">Ver películas de {p.nombre}</span>
                        <span className="block text-xs text-gray-500 truncate">
                          {[p.rol, p.conocidaPor.join(", ")].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      <ChevronRightIcon className="w-5 h-5 text-gray-400 shrink-0" />
                    </button>
                  ))}
                </div>
              )}

              {persona ? (
                <>
                  <div className="px-4 pb-2 flex items-center justify-between gap-2">
                    <h3 className="font-semibold text-sm">Películas de {persona.nombre}</h3>
                    <button
                      onClick={() => setPersona(null)}
                      className="min-h-[40px] px-2 text-sm font-medium text-blue-700 shrink-0"
                    >
                      Volver a los resultados
                    </button>
                  </div>
                  {persona.cargando && <p className="px-4 text-sm text-gray-500">Buscando sus películas…</p>}
                  {persona.error && <p className="px-4 text-sm text-red-700">No pudimos traer sus películas.</p>}
                  {persona.peliculas.length > 0 && <ul className="divide-y border-y">{persona.peliculas.map(fila)}</ul>}
                </>
              ) : (
                <>
                  {resultados.length > 0 && <ul className="divide-y border-y">{resultados.map(fila)}</ul>}
                  {texto.trim().length >= 2 && !buscando && resultados.length === 0 && personas.length === 0 && !error && (
                    <p className="px-4 text-sm text-gray-500">
                      No encontramos nada. Probá con otra palabra del título, el nombre del director o de un actor.
                    </p>
                  )}
                </>
              )}

              <div className="p-4">
                <button
                  onClick={() => {
                    setManual({ ...VACIO_MANUAL, titulo: texto.trim() });
                    setEstado("vista");
                    setRating(0);
                    setExtras([]);
                    setError("");
                    setPaso("manual");
                  }}
                  className="w-full min-h-[44px] rounded-md border border-dashed border-gray-300 text-sm text-gray-600 hover:bg-gray-50 flex items-center justify-center gap-2"
                >
                  <PencilSquareIcon className="w-5 h-5" /> ¿No la encontrás? Cargala a mano
                </button>
              </div>
            </div>
          )}

          {/* ---------- Paso 2: confirmar ---------- */}
          {paso === "confirmar" && (
            <>
              <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-5">
                {cargandoDetalle && (
                  <div className="flex gap-4 animate-pulse" aria-label="Cargando datos de la película">
                    <div className="w-28 aspect-[2/3] rounded-lg bg-gray-200" />
                    <div className="flex-1 space-y-2">
                      <div className="h-5 bg-gray-200 rounded w-3/4" />
                      <div className="h-4 bg-gray-200 rounded w-1/2" />
                      <div className="h-4 bg-gray-200 rounded w-2/3" />
                    </div>
                  </div>
                )}

                {error && <p className="text-sm text-red-700 bg-red-50 rounded-lg px-3 py-2">{error}</p>}

                {detalle && (
                  <>
                    <div className="flex gap-4">
                      <div className="w-28 shrink-0 aspect-[2/3] rounded-lg overflow-hidden bg-gray-200 shadow">
                        {detalle.poster && <img src={detalle.poster} alt="" className="w-full h-full object-cover" />}
                      </div>
                      <div className="min-w-0 space-y-1.5">
                        <h2 className="text-xl font-bold leading-tight">{detalle.titulo}</h2>
                        {detalle.titulo_original && <p className="text-sm text-gray-500">{detalle.titulo_original}</p>}
                        <p className="text-sm text-gray-600">
                          {[detalle.anio, formatearDuracion(detalle.duracion)].filter(Boolean).join(" · ")}
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {detalle.generos.map((g) => (
                            <span key={g} className="px-2 py-0.5 rounded-full bg-gray-100 text-xs text-gray-700">{g}</span>
                          ))}
                        </div>
                        {detalle.director !== "Desconocido" && (
                          <p className="text-sm text-gray-600">Dirigida por {detalle.director}</p>
                        )}
                      </div>
                    </div>

                    <p className="text-sm text-gray-700 leading-relaxed line-clamp-5">{detalle.sinopsis}</p>
                    <Trailer
                      key={`t-${detalle.tmdbId}`}
                      tmdbId={detalle.tmdbId}
                      titulo={detalle.titulo_original || detalle.titulo}
                      anio={detalle.anio}
                      className="w-full sm:w-auto justify-center"
                    />

                    {/* Dónde verla, antes de agregarla (se guarda junto con la película) */}
                    <DondeVerla
                      key={detalle.tmdbId}
                      movie={{
                        id: `tmdb-${detalle.tmdbId}`,
                        tmdb_id: detalle.tmdbId,
                        titulo: detalle.titulo,
                        titulo_original: detalle.titulo_original,
                        anio: detalle.anio,
                      }}
                      onDatos={setDisponibilidad}
                    />

                    {yaEsta ? (
                      <div className="rounded-xl border border-amber-300 bg-amber-50 p-3">
                        <p className="text-sm text-amber-700 font-medium">
                          Ya está cargada{yaEsta.agregado_por ? `: la subió ${userNames[yaEsta.agregado_por] || "alguien"}` : ""}.
                        </p>
                        <button
                          onClick={() => onOpenExisting(yaEsta.id)}
                          className="mt-2 min-h-[44px] px-4 rounded-md bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
                        >
                          Ver su ficha
                        </button>
                      </div>
                    ) : (
                      <>
                        {detalle.estrenada ? (
                          <section>
                            <h3 className="font-semibold mb-2">¿La viste?</h3>
                            <EstadoVista valor={estado} onChange={setEstado} />
                            {estado === "vista" && (
                              <div className="mt-3">
                                <p className="text-sm text-gray-600 text-center">Puntuala ahora (opcional)</p>
                                <StarRating value={rating} onChange={(n) => setRating(n === rating ? 0 : n)} size="lg" />
                              </div>
                            )}
                          </section>
                        ) : (
                          <p className="rounded-xl bg-blue-50 text-blue-700 text-sm px-3 py-2">
                            {detalle.estreno
                              ? `Se estrena el ${fechaLarga(detalle.estreno)}.`
                              : "Todavía no tiene fecha de estreno."}{" "}
                            Queda en tu lista de Quiero verla.
                          </p>
                        )}

                        {detalle.coleccion && partes.length > 0 && (
                          <section>
                            <h3 className="font-semibold">Es parte de una saga</h3>
                            <p className="text-xs text-gray-500 mb-2">
                              {partesFaltantes.length
                                ? "Podés sumar ahora las que faltan en la app."
                                : "Las demás películas de la saga ya están cargadas."}
                            </p>
                            <ul className="divide-y rounded-lg border">
                              {partes.map((p) => {
                                const ya = cargadaDe(p);
                                const marcada = extras.includes(p.id);
                                return (
                                  <li key={p.id}>
                                    <button
                                      type="button"
                                      disabled={!!ya}
                                      aria-pressed={marcada}
                                      onClick={() =>
                                        setExtras((prev) => (marcada ? prev.filter((x) => x !== p.id) : [...prev, p.id]))
                                      }
                                      className={`w-full min-h-[56px] flex items-center gap-3 px-3 py-2 text-left ${
                                        marcada ? "bg-blue-50" : ya ? "" : "hover:bg-gray-50"
                                      }`}
                                    >
                                      <span
                                        className={`w-6 h-6 shrink-0 rounded-md border-2 flex items-center justify-center ${
                                          ya ? "border-gray-300 bg-gray-100" : marcada ? "bg-blue-600 border-blue-600 text-white" : "border-gray-300"
                                        }`}
                                      >
                                        {(marcada || ya) && <CheckIcon className={`w-4 h-4 ${ya ? "text-gray-500" : ""}`} />}
                                      </span>
                                      <span className="min-w-0 flex-1">
                                        <span className="block text-sm font-medium leading-snug">{p.titulo}</span>
                                        <span className="text-xs text-gray-500">
                                          {p.anio}
                                          {ya ? " · ya está cargada" : ""}
                                        </span>
                                      </span>
                                    </button>
                                  </li>
                                );
                              })}
                            </ul>
                            {partesFaltantes.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setExtras(extras.length === partesFaltantes.length ? [] : partesFaltantes.map((p) => p.id))
                                }
                                className="mt-2 min-h-[40px] text-sm text-blue-700 font-medium"
                              >
                                {extras.length === partesFaltantes.length ? "Desmarcar todas" : "Marcar todas las que faltan"}
                              </button>
                            )}
                          </section>
                        )}
                      </>
                    )}
                  </>
                )}
              </div>

              {detalle && !yaEsta && (
                <div className="border-t p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                  <button
                    onClick={() => guardar(detalle)}
                    disabled={!!guardando}
                    className="w-full min-h-[48px] rounded-md bg-blue-600 text-white font-semibold hover:bg-blue-700 disabled:opacity-60"
                  >
                    {guardando || (extras.length ? `Agregar ${extras.length + 1} películas` : "Agregar película")}
                  </button>
                </div>
              )}
            </>
          )}

          {/* ---------- Carga manual ---------- */}
          {paso === "manual" && (
            <form onSubmit={guardarManual} className="flex-1 flex flex-col min-h-0">
              <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-3">
                {error && <p className="text-sm text-red-700 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
                <label className="block">
                  <span className="text-sm font-medium">Título *</span>
                  <input className={campo} value={manual.titulo} onChange={(e) => setManual({ ...manual, titulo: e.target.value })} required />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-sm font-medium">Año</span>
                    <input className={campo} inputMode="numeric" value={manual.anio} onChange={(e) => setManual({ ...manual, anio: e.target.value.replace(/\D/g, "").slice(0, 4) })} />
                  </label>
                  <label className="block">
                    <span className="text-sm font-medium">Duración (min)</span>
                    <input className={campo} inputMode="numeric" value={manual.duracion} onChange={(e) => setManual({ ...manual, duracion: e.target.value.replace(/\D/g, "").slice(0, 3) })} />
                  </label>
                </div>
                <label className="block">
                  <span className="text-sm font-medium">Género *</span>
                  <select className={campo} value={manual.genero} onChange={(e) => setManual({ ...manual, genero: e.target.value })} required>
                    <option value="">Elegí un género</option>
                    {GENEROS.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-sm font-medium">Director</span>
                  <input className={campo} value={manual.director} onChange={(e) => setManual({ ...manual, director: e.target.value })} />
                </label>
                <label className="block">
                  <span className="text-sm font-medium">Póster (link a la imagen)</span>
                  <input className={campo} type="url" inputMode="url" placeholder="https://…" value={manual.poster} onChange={(e) => setManual({ ...manual, poster: e.target.value })} />
                </label>
                <label className="block">
                  <span className="text-sm font-medium">Sinopsis</span>
                  <textarea className={`${campo} py-2`} rows={3} value={manual.sinopsis} onChange={(e) => setManual({ ...manual, sinopsis: e.target.value })} />
                </label>
                <section>
                  <h3 className="text-sm font-medium mb-2">¿La viste?</h3>
                  <EstadoVista valor={estado} onChange={setEstado} />
                  {estado === "vista" && (
                    <div className="mt-3">
                      <p className="text-sm text-gray-600 text-center">Puntuala ahora (opcional)</p>
                      <StarRating value={rating} onChange={(n) => setRating(n === rating ? 0 : n)} size="lg" />
                    </div>
                  )}
                </section>
              </div>
              <div className="border-t p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                <button
                  type="submit"
                  disabled={!!guardando || !manual.titulo.trim() || !manual.genero}
                  className="w-full min-h-[48px] rounded-md bg-blue-600 text-white font-semibold hover:bg-blue-700 disabled:opacity-60"
                >
                  {guardando || "Agregar película"}
                </button>
              </div>
            </form>
          )}
        </DialogPanel>
      </div>
    </Dialog>
  );
}
