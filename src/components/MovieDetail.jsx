import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import {
  XMarkIcon,
  EyeIcon,
  EyeSlashIcon,
  BookmarkIcon,
  PencilIcon,
  TrashIcon,
  ShareIcon,
  CheckCircleIcon,
  ClockIcon,
} from "@heroicons/react/24/outline";
import { BookmarkIcon as BookmarkSolid, StarIcon } from "@heroicons/react/24/solid";
import StarRating from "./StarRating";
import RatingHistory from "./RatingHistory";
import Comments from "./Comments";
import MiniPoster from "./MiniPoster";
import MasDelDirector from "./MasDelDirector";
import DondeVerla from "./DondeVerla";
import Trailer from "./Trailer";
import RecomendarSheet from "./RecomendarSheet";
import { compartirTarjeta } from "../lib/tarjeta";
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { PhotoIcon, LinkIcon, PaperAirplaneIcon, HeartIcon } from "@heroicons/react/24/outline";
import { nombreSaga } from "../lib/sagas";
import { conTransiciones } from "../hooks/useHashRoute";
import { generosDe, formatearDuracion } from "../lib/generos";
import { promedio, ratingDe, vio, quiereVer, delMismoDirector, recomendacionPorDirector, peliculasDeSaga } from "../lib/stats";

function fecha(iso) {
  return iso ? new Date(iso).toLocaleDateString("es-AR", { day: "numeric", month: "long", year: "numeric" }) : null;
}

/**
 * Ficha completa de una película.
 * En el celular ocupa casi toda la pantalla y se desliza desde abajo;
 * en la computadora es una ventana centrada con el póster al costado.
 */
export default function MovieDetail({
  movie,
  open,
  onClose,
  currentUser,
  users,
  userNames,
  toggleView,
  updateRating,
  deleteRating,
  toggleWatchlist,
  onEdit,
  onDelete,
  onCommentsCountChange,
  movies = [],
  onOpenMovie,
  onOpenProfile,
  sagaNombre,
  onAddFromTmdb,
  onTmdbId,
  onDisponibilidad,
  onOpenSaga,
  foco,
  onFocoUsado,
  recibidas = [], // recomendaciones que me hicieron de esta película: [{ de_usuario, mensaje }]
  enviadas = [], // a quiénes ya se la recomendé
  onRecomendar,
}) {
  const [recomendando, setRecomendando] = useState(false);

  // Si se abrió desde un aviso (comentario, plataforma), ir directo a esa parte
  useEffect(() => {
    if (!open || !foco) return;
    const t = setTimeout(() => {
      document.getElementById(foco)?.scrollIntoView({ behavior: "smooth", block: "start" });
      onFocoUsado?.();
    }, 450);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sólo al abrir
  }, [open, foco]);
  const [verHistorial, setVerHistorial] = useState(false);
  const [recienPuntuada, setRecienPuntuada] = useState(false);
  const [compartido, setCompartido] = useState("");
  const [quitando, setQuitando] = useState(false);

  if (!movie) return null;

  const uid = currentUser?.id;
  const miRating = ratingDe(movie, uid) || 0;
  const loVi = vio(movie, uid);
  const loQuiero = quiereVer(movie, uid);
  const esMia = movie.agregado_por === uid;
  const votos = movie.ratings?.length || 0;
  const prom = promedio(movie);
  const generos = generosDe(movie);
  const meta = [movie.anio, formatearDuracion(movie.duracion)].filter(Boolean).join(" · ");
  const saga = peliculasDeSaga(movie, movies);
  const enSaga = new Set(saga.map((m) => m.id));
  // "Del mismo director" no repite las que ya aparecen en la saga
  const mismoDirector = delMismoDirector(movie, movies).filter((m) => !enSaga.has(m.id));
  const posicionEnSaga = saga.findIndex((m) => m.id === movie.id) + 1;
  const proximaDeSaga = saga.find((m) => m.id !== movie.id && !vio(m, uid));
  const recomendada = miRating >= 4 ? recomendacionPorDirector(movie, movies, uid) : null;

  async function puntuar(n) {
    if (!loVi) return;
    if (miRating && miRating !== n) {
      const ok = confirm(
        `Ya la puntuaste con ${miRating} estrella${miRating !== 1 ? "s" : ""}. ¿Cambiar a ${n} estrella${n !== 1 ? "s" : ""}?`,
      );
      if (!ok) return;
    }
    await updateRating(movie.id, uid, n);
    setRecienPuntuada(n >= 4);
  }

  // Imagen con los votos del grupo, para WhatsApp o historias
  async function compartirImagen() {
    setCompartido("Armando la imagen…");
    try {
      const r = await compartirTarjeta(movie, userNames);
      setCompartido(r === "descargada" ? "Imagen descargada" : "");
    } catch {
      setCompartido("No se pudo armar la imagen");
    }
    setTimeout(() => setCompartido(""), 2500);
  }

  // Compartir: en el celular abre el menú del sistema (WhatsApp, etc.);
  // si no está disponible, copia el link.
  async function compartir() {
    const url = `${window.location.origin}/#/peliculas/p/${encodeURIComponent(movie.id)}`;
    const texto = `${movie.titulo}${movie.anio ? ` (${movie.anio})` : ""} en Los pibes cinéfilos`;
    try {
      if (navigator.share) {
        await navigator.share({ title: movie.titulo, text: texto, url });
        return;
      }
      await navigator.clipboard.writeText(`${texto}: ${url}`);
      setCompartido("Link copiado");
    } catch (err) {
      if (err?.name === "AbortError") return; // canceló el menú de compartir
      setCompartido("No se pudo compartir");
    }
    setTimeout(() => setCompartido(""), 2500);
  }

  async function quitar() {
    setQuitando(true);
    const ok = await deleteRating(movie.id, uid);
    setQuitando(false);
    if (!ok) alert("No se pudo quitar la puntuación. Probá de nuevo en un rato.");
  }

  function eliminar() {
    if (!confirm(`¿Eliminar "${movie.titulo}"? Se borran también sus vistas, votos y comentarios.`)) return;
    onDelete(movie.id);
    onClose();
  }

  // Si el navegador hace la transición del póster, el diálogo no anima por su cuenta
  const animaNavegador = conTransiciones();

  return (
    <Dialog open={open} onClose={onClose} className="relative z-50">
      <DialogBackdrop
        transition={!animaNavegador}
        className="fixed inset-0 bg-black/50 transition-opacity duration-200 data-[closed]:opacity-0 [view-transition-name:ficha-fondo]"
      />
      <div className="fixed inset-0 flex items-end md:items-center justify-center md:p-6">
        <DialogPanel
          transition={!animaNavegador}
          className="[view-transition-name:ficha-panel] w-full md:max-w-3xl h-[94dvh] md:h-auto md:max-h-[90vh] bg-white rounded-t-2xl md:rounded-2xl shadow-xl flex flex-col overflow-hidden transition duration-200 ease-out data-[closed]:translate-y-8 data-[closed]:opacity-0 md:data-[closed]:translate-y-0 md:data-[closed]:scale-95"
        >
          {/* Contenido con scroll */}
          <div className="flex-1 overflow-y-auto overscroll-contain">
            {/* Portada: el póster de fondo, desenfocado, con una capa oscura para que el texto se lea siempre */}
            <div className="relative overflow-hidden bg-[#0b0d12]">
              {movie.poster && (
                <img
                  src={movie.poster}
                  alt=""
                  aria-hidden="true"
                  className="absolute inset-0 w-full h-full object-cover scale-125 blur-2xl opacity-60"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/65 to-black/90" aria-hidden="true" />
              <div className="relative px-4 pt-2 pb-5 md:px-6 md:pt-6 md:pb-6">
                <div className="flex justify-center md:hidden" aria-hidden="true">
                  <span className="w-10 h-1.5 rounded-full bg-[#ffffff66]" />
                </div>
                <button
                  onClick={onClose}
                  className="absolute right-2 top-2 md:right-3 md:top-3 w-11 h-11 flex items-center justify-center rounded-full bg-black/40 text-[#fff] hover:bg-black/60"
                  aria-label="Cerrar ficha"
                >
                  <XMarkIcon className="w-6 h-6" />
                </button>
                <div className="mt-3 md:mt-0 flex gap-4 md:gap-6 items-end">
                  <div
                    data-ficha-poster
                    className="w-28 md:w-44 shrink-0 aspect-[2/3] rounded-lg overflow-hidden bg-[#ffffff1a] shadow-2xl ring-1 ring-[#ffffff33]"
                  >
                    {movie.poster ? (
                      <img src={movie.poster} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-[#e5e7eb] p-2 text-center">
                        {movie.titulo}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 pb-1 text-[#fff] [text-shadow:0_1px_8px_rgba(0,0,0,0.6)]">
                    <DialogTitle className="text-2xl md:text-4xl font-extrabold leading-tight">{movie.titulo}</DialogTitle>
                    {movie.titulo_original && movie.titulo_original !== movie.titulo && (
                      <p className="text-sm text-[#e5e7eb] mt-0.5" title="Título original">{movie.titulo_original}</p>
                    )}
                    {meta && <p className="text-sm text-[#e5e7eb] mt-1">{meta}</p>}
                    {movie.sinopsis && <SinopsisPortada texto={movie.sinopsis} />}
                  </div>
                </div>
              </div>
            </div>

            <div className="p-4 md:p-6">
              <div className="space-y-5 min-w-0">
                <Datos movie={movie} generos={generos} userNames={userNames} />

                {recibidas.length > 0 && (
                  <div className="rounded-xl bg-pink-50 border border-pink-100 dark:bg-[#3b1023] dark:border-[#5b1a36] px-3 py-2.5 flex gap-2">
                    <HeartIcon className="w-5 h-5 text-pink-700 dark:text-[#f9a8d4] shrink-0 mt-0.5" />
                    <div className="text-sm text-gray-800 space-y-1">
                      {recibidas.map((r) => (
                        <p key={r.de_usuario}>
                          <strong>Te la recomendó {userNames[r.de_usuario] || "alguien"}</strong>
                          {r.mensaje ? <span className="text-gray-700">: «{r.mensaje}»</span> : null}
                        </p>
                      ))}
                    </div>
                  </div>
                )}

                {/* Acciones */}
                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => toggleView(movie.id, uid, "vista")}
                    className={`min-h-[44px] rounded-md text-sm font-medium flex items-center justify-center gap-1.5 ${
                      loVi ? "bg-green-700 text-white" : "bg-gray-100 text-gray-700"
                    }`}
                  >
                    <EyeIcon className="w-5 h-5" /> Vi
                  </button>
                  <button
                    onClick={() => toggleView(movie.id, uid, "no vista")}
                    className={`min-h-[44px] rounded-md text-sm font-medium flex items-center justify-center gap-1.5 ${
                      !loVi ? "bg-red-600 text-white" : "bg-gray-100 text-gray-700"
                    }`}
                  >
                    <EyeSlashIcon className="w-5 h-5" /> No vi
                  </button>
                  <button
                    onClick={() => toggleWatchlist(movie.id)}
                    disabled={loVi}
                    title={loVi ? "Ya la viste" : undefined}
                    className={`min-h-[44px] rounded-md text-sm font-medium flex items-center justify-center gap-1.5 disabled:opacity-40 ${
                      loQuiero ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-700"
                    }`}
                    aria-pressed={loQuiero}
                  >
                    {loQuiero ? <BookmarkSolid className="w-5 h-5" /> : <BookmarkIcon className="w-5 h-5" />}
                    Quiero verla
                  </button>
                </div>

                {/* Tu puntuación */}
                <section>
                  <h3 className="font-semibold mb-1">Tu puntuación</h3>
                  <StarRating
                    value={miRating}
                    onChange={puntuar}
                    disabled={!loVi}
                    size="lg"
                    disabledHint="Marcala como vista para puntuarla"
                  />
                  {!loVi && (
                    <p className="text-xs text-gray-500 text-center mt-1">Marcala como vista para puntuarla.</p>
                  )}
                  <div className="flex justify-center gap-4 mt-1 text-sm">
                    {miRating > 0 && (
                      <button
                        onClick={quitar}
                        disabled={quitando}
                        className="min-h-[44px] px-2 text-gray-500 hover:text-red-600 flex items-center gap-1 disabled:opacity-50"
                      >
                        <XMarkIcon className="w-4 h-4" /> {quitando ? "Quitando…" : "Quitar puntuación"}
                      </button>
                    )}
                    <button
                      onClick={() => setVerHistorial((v) => !v)}
                      className="min-h-[44px] px-2 text-gray-500 hover:text-blue-600 flex items-center gap-1"
                      aria-expanded={verHistorial}
                    >
                      <ClockIcon className="w-4 h-4" /> {verHistorial ? "Ocultar historial" : "Historial"}
                    </button>
                  </div>
                  {verHistorial && (
                    <RatingHistory
                      movie={movie}
                      userId={uid}
                      currentRating={miRating}
                      onRestore={(n) => updateRating(movie.id, uid, n)}
                    />
                  )}
                  {recomendada && (
                    <Recomendacion
                      movie={movie}
                      recomendada={recomendada}
                      destacada={recienPuntuada}
                      enLista={quiereVer(recomendada, uid)}
                      onOpen={() => onOpenMovie?.(recomendada)}
                      onQuiero={() => toggleWatchlist(recomendada.id)}
                    />
                  )}
                </section>

                {/* Lo que opina el grupo */}
                <section>
                  <div className="flex items-baseline justify-between mb-2">
                    <h3 className="font-semibold">El grupo</h3>
                    {votos > 0 && (
                      <span className="text-sm text-gray-600 flex items-center gap-1">
                        <StarIcon className="w-4 h-4 text-yellow-400" />
                        <strong>{prom.toFixed(1)}</strong> · {votos} voto{votos !== 1 ? "s" : ""}
                      </span>
                    )}
                  </div>
                  <ul className="divide-y rounded-lg border">
                    {users.map((u) => {
                      const r = ratingDe(movie, u.id);
                      const v = vio(movie, u.id);
                      const q = quiereVer(movie, u.id);
                      return (
                        <li key={u.id}>
                          <button
                            onClick={() => onOpenProfile?.(u.id)}
                            className="w-full min-h-[44px] flex items-center justify-between px-3 py-2 text-sm text-left hover:bg-gray-50"
                            aria-label={`Ver perfil de ${u.nombre}`}
                          >
                          <span className="flex items-center gap-2">
                            <span className="w-7 h-7 rounded-full bg-gray-200 text-xs font-semibold flex items-center justify-center">
                              {u.nombre.charAt(0)}
                            </span>
                            {u.nombre}
                            {u.id === uid && <span className="text-gray-400">(vos)</span>}
                          </span>
                          <span className="text-gray-600">
                            {r ? (
                              <span className="flex items-center gap-0.5 font-medium">
                                {r} <StarIcon className="w-4 h-4 text-yellow-400" />
                              </span>
                            ) : v ? (
                              <span className="text-gray-400">La vio, sin votar</span>
                            ) : q ? (
                              <span className="text-blue-600">Quiere verla</span>
                            ) : (
                              <span className="text-gray-400">No la vio</span>
                            )}
                          </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>

                <div id="seccion-donde-verla" className="scroll-mt-4">
                <DondeVerla
                  movie={movie}
                  onTmdbId={(id) => onTmdbId?.(movie.id, id)}
                  onDatos={(d) => onDisponibilidad?.(movie.id, d)}
                />
                </div>

                {/* Sinopsis y tráiler */}
                <section>
                  {/* En pantallas grandes la sinopsis ya está en el encabezado */}
                  <div className={movie.sinopsis ? "md:hidden" : ""}>
                    <h3 className="font-semibold mb-1">Sinopsis</h3>
                    <p className="text-sm text-gray-700 leading-relaxed">
                      {movie.sinopsis || "Sin sinopsis disponible."}
                    </p>
                  </div>
                  <div className={`mt-3 ${movie.sinopsis ? "md:mt-0" : ""} flex flex-wrap gap-2`}>
                    <Trailer tmdbId={movie.tmdb_id} titulo={movie.titulo_original || movie.titulo} anio={movie.anio} />
                    {onRecomendar && users.length > 1 && (
                      <button
                        onClick={() => setRecomendando(true)}
                        className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-md bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
                      >
                        <PaperAirplaneIcon className="w-5 h-5" /> Recomendar
                      </button>
                    )}
                    <Menu as="div" className="relative">
                      <MenuButton className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-md bg-gray-100 text-gray-800 text-sm font-medium hover:bg-gray-200">
                        {compartido === "Link copiado" ? <CheckCircleIcon className="w-5 h-5" /> : <ShareIcon className="w-5 h-5" />}
                        {compartido || "Compartir"}
                      </MenuButton>
                      <MenuItems
                        anchor="bottom start"
                        className="z-[70] w-64 mt-1 rounded-xl bg-white shadow-lg ring-1 ring-black/10 p-1 focus:outline-none"
                      >
                        <MenuItem>
                          <button
                            onClick={compartirImagen}
                            className="w-full min-h-[48px] flex items-center gap-3 rounded-lg px-3 text-left text-sm data-[focus]:bg-gray-100"
                          >
                            <PhotoIcon className="w-5 h-5 text-gray-600" />
                            <span>
                              <span className="block font-medium">Imagen con los votos</span>
                              <span className="block text-xs text-gray-600">Para WhatsApp o historias</span>
                            </span>
                          </button>
                        </MenuItem>
                        <MenuItem>
                          <button
                            onClick={compartir}
                            className="w-full min-h-[48px] flex items-center gap-3 rounded-lg px-3 text-left text-sm data-[focus]:bg-gray-100"
                          >
                            <LinkIcon className="w-5 h-5 text-gray-600" />
                            <span className="font-medium">Link a la ficha</span>
                          </button>
                        </MenuItem>
                      </MenuItems>
                    </Menu>
                  </div>
                </section>

                {saga.length > 1 && (
                  <section>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-semibold">Saga: {sagaNombre ? nombreSaga(sagaNombre) : "sin nombre"}</h3>
                      {onOpenSaga && (
                        <button
                          onClick={() => onOpenSaga(movie.saga_id)}
                          className="min-h-[40px] text-sm font-medium text-blue-700 shrink-0"
                        >
                          Ver saga completa
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 mb-2">
                      Esta es la {posicionEnSaga}ª de {saga.length} en la colección.
                      {proximaDeSaga ? ` Te falta ver «${proximaDeSaga.titulo}».` : " Ya viste todas las demás."}
                    </p>
                    <ol className="divide-y rounded-lg border">
                      {saga.map((m, i) => {
                        const actual = m.id === movie.id;
                        const v = vio(m, uid);
                        const r = ratingDe(m, uid);
                        return (
                          <li key={m.id}>
                            <button
                              onClick={() => !actual && onOpenMovie?.(m)}
                              disabled={actual}
                              aria-current={actual ? "true" : undefined}
                              className={`w-full min-h-[48px] flex items-center gap-3 px-3 py-2 text-left text-sm ${
                                actual ? "bg-blue-50" : "hover:bg-gray-50"
                              }`}
                            >
                              <span className="w-6 text-center font-bold text-gray-500">{i + 1}</span>
                              <span className="min-w-0 flex-1">
                                <span className={`block leading-snug ${actual ? "font-semibold text-blue-800" : "font-medium"}`}>
                                  {m.titulo}
                                </span>
                                <span className="text-xs text-gray-500">{m.anio || ""}</span>
                              </span>
                              <span className="shrink-0 text-xs">
                                {actual ? (
                                  <span className="text-blue-700 font-medium">Estás acá</span>
                                ) : r ? (
                                  <span className="flex items-center gap-0.5 text-gray-700 font-medium">
                                    {r} <StarIcon className="w-3.5 h-3.5 text-yellow-400" />
                                  </span>
                                ) : v ? (
                                  <span className="text-green-700">La viste</span>
                                ) : (
                                  <span className="text-gray-500">Te falta</span>
                                )}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ol>
                  </section>
                )}

                {mismoDirector.length > 0 && (
                  <section>
                    <h3 className="font-semibold">Del mismo director</h3>
                    <p className="text-xs text-gray-500 mb-2">Otras películas de {movie.director} en la colección.</p>
                    <div className="-mx-4 px-4 md:mx-0 md:px-0 overflow-x-auto no-scrollbar">
                      <div className="flex gap-3">
                        {mismoDirector.map((m) => {
                          const v = vio(m, uid);
                          const q = quiereVer(m, uid);
                          const r = ratingDe(m, uid);
                          return (
                            <MiniPoster key={m.id} movie={m} onOpen={() => onOpenMovie?.(m)} className="w-24">
                              <div className="text-[11px] mt-0.5">
                                {r ? (
                                  <span className="text-gray-600 flex items-center gap-0.5">
                                    Le pusiste {r} <StarIcon className="w-3 h-3 text-yellow-400" />
                                  </span>
                                ) : v ? (
                                  <span className="text-green-700">La viste</span>
                                ) : q ? (
                                  <span className="text-blue-600">En tu lista</span>
                                ) : (
                                  <span className="text-gray-400">{m.anio || "No la viste"}</span>
                                )}
                              </div>
                            </MiniPoster>
                          );
                        })}
                      </div>
                    </div>
                  </section>
                )}

                {onAddFromTmdb && (
                  <MasDelDirector key={movie.director} director={movie.director} movies={movies} onAdd={onAddFromTmdb} />
                )}

                <div id="seccion-comentarios" className="scroll-mt-4">
                <Comments
                  movieId={movie.id}
                  currentUser={currentUser}
                  userNames={userNames}
                  onCountChange={(n) => onCommentsCountChange?.(movie.id, n)}
                  onOpenProfile={onOpenProfile}
                />
                </div>

                {esMia && (
                  <section className="flex gap-2 pt-2 border-t">
                    <button
                      onClick={() => onEdit(movie)}
                      className="flex-1 min-h-[44px] rounded-md text-sm font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 flex items-center justify-center gap-1.5"
                    >
                      <PencilIcon className="w-4 h-4" /> Editar
                    </button>
                    <button
                      onClick={eliminar}
                      className="flex-1 min-h-[44px] rounded-md text-sm font-medium text-red-700 bg-red-50 hover:bg-red-100 flex items-center justify-center gap-1.5"
                    >
                      <TrashIcon className="w-4 h-4" /> Eliminar
                    </button>
                  </section>
                )}
                <div className="h-[env(safe-area-inset-bottom)]" />
              </div>
            </div>
          </div>
        </DialogPanel>
      </div>
      <RecomendarSheet
        open={recomendando}
        onClose={() => setRecomendando(false)}
        movie={movie}
        users={users}
        currentUser={currentUser}
        enviadas={enviadas}
        onEnviar={(para, mensaje) => onRecomendar(movie.id, para, mensaje)}
      />
    </Dialog>
  );
}

function Datos({ movie, generos, userNames }) {
  const autor = movie.agregado_por ? userNames[movie.agregado_por] : null;
  return (
    <div className="space-y-1.5 text-sm text-gray-600">
      {generos.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {generos.map((g) => (
            <span key={g} className="px-2 py-0.5 rounded-full bg-gray-100 text-xs text-gray-700">
              {g}
            </span>
          ))}
        </div>
      )}
      {movie.director && movie.director !== "Desconocido" && <p>Dirigida por {movie.director}</p>}
      {autor && (
        <p className="text-xs text-gray-400">
          Subida por <span className="text-gray-600 font-medium">{autor}</span>
          {movie.created_at && ` el ${fecha(movie.created_at)}`}
        </p>
      )}
    </div>
  );
}

/** "¿Te gustó X? Entonces mirá Y", otra película del mismo director. */
function Recomendacion({ movie, recomendada, destacada, enLista, onOpen, onQuiero }) {
  return (
    <div
      className={`mt-3 rounded-xl border p-3 flex gap-3 items-start transition ${
        destacada ? "border-amber-300 bg-amber-50 ring-2 ring-amber-200" : "border-gray-200 bg-gray-50"
      }`}
      role="status"
    >
      <button onClick={onOpen} className="w-16 shrink-0 aspect-[2/3] rounded-md overflow-hidden bg-gray-200 shadow-sm" aria-label={`Abrir ficha de ${recomendada.titulo}`}>
        {recomendada.poster && <img src={recomendada.poster} alt="" className="w-full h-full object-cover" />}
      </button>
      <div className="min-w-0 flex-1">
        <p className="text-sm leading-snug">
          ¿Te gustó <strong>«{movie.titulo}»</strong>? Entonces mirá <strong>«{recomendada.titulo}»</strong>, otra
          película de {movie.director}.
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            onClick={onOpen}
            className="min-h-[40px] px-3 rounded-md bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
          >
            Ver ficha
          </button>
          <button
            onClick={onQuiero}
            aria-pressed={enLista}
            className={`min-h-[40px] px-3 rounded-md text-sm font-medium flex items-center gap-1.5 ${
              enLista ? "bg-blue-100 text-blue-700" : "bg-white border border-gray-300 text-gray-700 hover:bg-gray-100"
            }`}
          >
            {enLista ? <BookmarkSolid className="w-4 h-4" /> : <BookmarkIcon className="w-4 h-4" />}
            {enLista ? "En tu lista" : "Quiero verla"}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Sinopsis en el encabezado (sólo en pantallas grandes): hasta 5 renglones, con "Leer más" si no entra. */
function SinopsisPortada({ texto }) {
  const ref = useRef(null);
  const [abierta, setAbierta] = useState(false);
  const [corta, setCorta] = useState(false);
  useLayoutEffect(() => {
    setAbierta(false);
  }, [texto]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || abierta) return;
    const medir = () => setCorta(el.scrollHeight > el.clientHeight + 1);
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, [texto, abierta]);
  return (
    <div className="hidden md:block mt-3 max-w-prose [text-shadow:none]">
      <p ref={ref} className={`text-sm leading-relaxed text-[#e5e7eb] ${abierta ? "" : "line-clamp-5"}`}>
        {texto}
      </p>
      {(corta || abierta) && (
        <button
          onClick={() => setAbierta((v) => !v)}
          aria-expanded={abierta}
          className="mt-1 min-h-[32px] text-sm font-semibold text-[#fff] underline underline-offset-2 hover:text-[#e5e7eb]"
        >
          {abierta ? "Leer menos" : "Leer más"}
        </button>
      )}
    </div>
  );
}

