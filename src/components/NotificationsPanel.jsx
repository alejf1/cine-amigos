import { useMemo, useState } from "react";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import {
  XMarkIcon,
  Cog6ToothIcon,
  ArrowLeftIcon,
  FilmIcon,
  TvIcon,
  ChevronDownIcon,
  BellSlashIcon,
} from "@heroicons/react/24/outline";
import { StarIcon } from "@heroicons/react/24/solid";
import { agrupar, haceCuanto, listaNombres, tituloDelMensaje, TIPOS_AVISO } from "../lib/avisos";
import { nombrePlataforma } from "../lib/plataformas";

const COLORES = ["bg-blue-600", "bg-red-600", "bg-green-700", "bg-purple-600", "bg-amber-700", "bg-teal-700", "bg-indigo-600", "bg-pink-700"];

function Avatar({ nombre, color }) {
  return (
    <span className={`w-10 h-10 rounded-full ${color} text-white font-bold flex items-center justify-center shrink-0`}>
      {(nombre || "?").charAt(0).toUpperCase()}
    </span>
  );
}

function Icono(props) {
  return (
    <span className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${props.clase}`}>
      <props.Icon className="w-5 h-5" />
    </span>
  );
}

function Poster({ movie, chico }) {
  return (
    <span className={`block ${chico ? "w-8" : "w-10"} aspect-[2/3] rounded overflow-hidden bg-gray-200 shrink-0 shadow-sm`}>
      {movie?.poster && <img src={movie.poster} alt="" loading="lazy" className="w-full h-full object-cover" />}
    </span>
  );
}

/** Un aviso (o un grupo de avisos parecidos del mismo día) */
function Aviso({ grupo, nuevo, movies, userNames, colorDe, onIr }) {
  const [abierto, setAbierto] = useState(false);
  const n = grupo.items[0];
  const peli = (id) => movies.find((m) => m.id === id);
  const titulo = (x) => peli(x.pelicula_id)?.titulo || tituloDelMensaje(x.mensaje) || "una película";
  const quienes = listaNombres(grupo.items.map((x) => userNames[x.origin_usuario_id] || "Alguien"));
  const T = ({ children }) => <strong className="font-semibold text-gray-900">{children}</strong>;

  let izquierda;
  let texto;
  let extra = null;
  let derecha = <Poster movie={peli(n.pelicula_id)} />;
  let accion = () => onIr({ tipo: "ficha", peliculaId: n.pelicula_id });

  switch (grupo.tipo) {
    case "agrego_pelicula": {
      izquierda = <Avatar nombre={userNames[n.origin_usuario_id]} color={colorDe(n.origin_usuario_id)} />;
      const cant = grupo.items.length;
      texto =
        cant === 1 ? (
          <>
            <T>{quienes}</T> agregó <T>{titulo(n)}</T>
          </>
        ) : (
          <>
            <T>{quienes}</T> agregó <T>{cant} películas</T>
          </>
        );
      if (cant > 1) {
        derecha = (
          <span className="flex -space-x-4 shrink-0">
            {grupo.items.slice(0, 3).map((x) => (
              <span key={x.id} className="block ring-2 ring-white dark:ring-[#161b22] rounded">
                <Poster movie={peli(x.pelicula_id)} chico />
              </span>
            ))}
          </span>
        );
        accion = () => setAbierto((v) => !v);
        extra = abierto && (
          <ul className="mt-2 space-y-1">
            {grupo.items.map((x) => (
              <li key={x.id}>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onIr({ tipo: "ficha", peliculaId: x.pelicula_id });
                  }}
                  className="w-full min-h-[44px] flex items-center gap-2 rounded-lg px-2 hover:bg-gray-100 text-left text-sm"
                >
                  <Poster movie={peli(x.pelicula_id)} chico />
                  <span className="truncate">{titulo(x)}</span>
                </button>
              </li>
            ))}
          </ul>
        );
      }
      break;
    }
    case "comentario":
      izquierda = <Avatar nombre={userNames[n.origin_usuario_id]} color={colorDe(n.origin_usuario_id)} />;
      texto = (
        <>
          <T>{quienes}</T> {new Set(grupo.items.map((x) => x.origin_usuario_id)).size > 1 ? "comentaron" : "comentó"} en{" "}
          <T>{titulo(n)}</T>
        </>
      );
      extra = n.datos?.spoiler ? (
        <span className="block mt-1 text-xs text-gray-600 italic">Comentario con spoiler</span>
      ) : n.datos?.extracto ? (
        <span className="block mt-1 text-sm text-gray-600 line-clamp-2">«{n.datos.extracto}»</span>
      ) : null;
      accion = () => onIr({ tipo: "ficha", peliculaId: n.pelicula_id, foco: "seccion-comentarios" });
      break;
    case "reaccion": {
      izquierda = <Avatar nombre={userNames[n.origin_usuario_id]} color={colorDe(n.origin_usuario_id)} />;
      const emojis = [...new Set(grupo.items.map((x) => x.datos?.emoji).filter(Boolean))].join(" ");
      texto = (
        <>
          <T>{quienes}</T> {grupo.items.length > 1 ? "reaccionaron" : "reaccionó"} {emojis} a tu comentario en <T>{titulo(n)}</T>
        </>
      );
      accion = () => onIr({ tipo: "ficha", peliculaId: n.pelicula_id, foco: "seccion-comentarios" });
      break;
    }
    case "puntuo_tu_pelicula":
      izquierda = <Avatar nombre={userNames[n.origin_usuario_id]} color={colorDe(n.origin_usuario_id)} />;
      texto = (
        <>
          <T>{quienes}</T> {grupo.items.length > 1 ? "puntuaron" : "puntuó"} <T>{titulo(n)}</T>, que subiste vos
        </>
      );
      extra = (
        <span className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-gray-600">
          {grupo.items.map((x) => (
            <span key={x.id} className="inline-flex items-center gap-0.5">
              {userNames[x.origin_usuario_id] || "Alguien"}: {x.datos?.rating}
              <StarIcon className="w-3.5 h-3.5 text-yellow-400" aria-label="estrellas" />
            </span>
          ))}
        </span>
      );
      break;
    case "noche_abierta":
      izquierda = <Icono Icon={FilmIcon} clase="bg-red-50 text-red-700" />;
      texto = (
        <>
          <T>{userNames[n.origin_usuario_id] || "Alguien"}</T> armó una <T>Noche de cine</T>: ¡votá!
        </>
      );
      derecha = null;
      accion = () => onIr({ tipo: "noche" });
      break;
    case "noche_cerrada":
      izquierda = <Icono Icon={FilmIcon} clase="bg-red-50 text-red-700" />;
      texto = (
        <>
          Se cerró la Noche de cine: ganó <T>{titulo(n)}</T>
        </>
      );
      break;
    case "recomendacion":
      izquierda = <Avatar nombre={userNames[n.origin_usuario_id]} color={colorDe(n.origin_usuario_id)} />;
      texto = (
        <>
          <T>{quienes}</T> te {grupo.items.length > 1 ? "recomendaron" : "recomendó"} <T>{titulo(n)}</T>
        </>
      );
      extra = n.datos?.mensaje ? <span className="block mt-1 text-sm text-gray-600 line-clamp-2">«{n.datos.mensaje}»</span> : null;
      break;
    case "recomendacion_vista":
      izquierda = <Avatar nombre={userNames[n.origin_usuario_id]} color={colorDe(n.origin_usuario_id)} />;
      texto = (
        <>
          <T>{quienes}</T> vio <T>{titulo(n)}</T>, que le recomendaste
        </>
      );
      extra = (
        <span className="mt-1 inline-flex items-center gap-0.5 text-xs text-gray-600">
          Le puso {n.datos?.rating}
          <StarIcon className="w-3.5 h-3.5 text-yellow-400" aria-label="estrellas" />
        </span>
      );
      break;
    case "llego_a_plataforma":
      izquierda = <Icono Icon={TvIcon} clase="bg-blue-50 text-blue-700" />;
      texto = (
        <>
          <T>{titulo(n)}</T>, de tu lista Quiero verla, ya está en <T>{nombrePlataforma(n.datos?.plataforma)}</T>
        </>
      );
      accion = () => onIr({ tipo: "ficha", peliculaId: n.pelicula_id, foco: "seccion-donde-verla" });
      break;
    default:
      izquierda = <Avatar nombre={userNames[n.origin_usuario_id]} color={colorDe(n.origin_usuario_id)} />;
      texto = n.mensaje;
  }

  const sinDestino = !n.pelicula_id && grupo.tipo !== "noche_abierta";
  return (
    <li>
      <div
        role="button"
        tabIndex={0}
        onClick={sinDestino ? undefined : accion}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && !sinDestino && (e.preventDefault(), accion())}
        className={`relative flex gap-3 px-4 py-3 text-left ${sinDestino ? "" : "cursor-pointer hover:bg-gray-50"} ${nuevo ? "bg-blue-50" : ""}`}
      >
        {nuevo && <span className="absolute left-1.5 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-blue-600" aria-label="Nueva" />}
        {izquierda}
        <div className="min-w-0 flex-1">
          <p className="text-sm text-gray-800 leading-snug">{texto}</p>
          {extra}
          <p className="mt-1 text-xs text-gray-600 flex items-center gap-1">
            {haceCuanto(grupo.fecha)}
            {grupo.tipo === "agrego_pelicula" && grupo.items.length > 1 && (
              <>
                {" · "}
                <span className="inline-flex items-center text-blue-700 font-medium">
                  {abierto ? "Ocultar" : "Ver cuáles"}
                  <ChevronDownIcon className={`w-3.5 h-3.5 transition-transform ${abierto ? "rotate-180" : ""}`} />
                </span>
              </>
            )}
          </p>
        </div>
        {derecha && <span className="self-start shrink-0">{derecha}</span>}
      </div>
    </li>
  );
}

function Preferencias({ apagados, onGuardar, onVolver }) {
  const [off, setOff] = useState(apagados);
  const [guardando, setGuardando] = useState(false);
  return (
    <>
      <div className="flex-1 overflow-y-auto overscroll-contain p-4">
        <p className="text-sm text-gray-600">Elegí de qué querés que te avisemos.</p>
        <ul className="mt-3 divide-y rounded-xl border">
          {TIPOS_AVISO.map((t) => {
            const on = !off.includes(t.clave);
            return (
              <li key={t.clave}>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  onClick={() => setOff((o) => (on ? [...o, t.clave] : o.filter((x) => x !== t.clave)))}
                  className="w-full min-h-[64px] flex items-center gap-3 px-3 py-2 text-left"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{t.titulo}</span>
                    <span className="block text-xs text-gray-600">{t.detalle}</span>
                  </span>
                  <span className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${on ? "bg-blue-600" : "bg-gray-300"}`}>
                    <span className={`block w-5 h-5 rounded-full bg-[#fff] shadow transition-transform ${on ? "translate-x-5" : ""}`} />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="border-t p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex gap-2">
        <button onClick={onVolver} className="flex-1 min-h-[48px] rounded-md bg-gray-100 text-gray-800 font-medium hover:bg-gray-200">
          Cancelar
        </button>
        <button
          onClick={async () => {
            setGuardando(true);
            const ok = await onGuardar(off);
            setGuardando(false);
            if (ok) onVolver();
          }}
          disabled={guardando}
          className="flex-1 min-h-[48px] rounded-md bg-blue-600 text-white font-semibold hover:bg-blue-700 disabled:opacity-60"
        >
          {guardando ? "Guardando…" : "Guardar"}
        </button>
      </div>
    </>
  );
}

/**
 * Panel de notificaciones: en el celular sube desde abajo; en la computadora se abre arriba a la derecha.
 * Lo que estaba sin leer al abrirlo se marca como leído y queda resaltado mientras el panel siga abierto.
 */
export default function NotificationsPanel({
  open,
  onClose,
  notifications,
  nuevas,
  movies,
  users,
  userNames,
  apagados,
  onGuardarPreferencias,
  onIr,
}) {
  const [vista, setVista] = useState("lista");
  const grupos = useMemo(() => agrupar(notifications), [notifications]);
  const colorDe = (id) => {
    const i = users.findIndex((u) => u.id === id);
    return COLORES[(i < 0 ? 0 : i) % COLORES.length];
  };
  const secciones = ["Hoy", "Ayer", "Esta semana", "Antes"]
    .map((s) => ({ s, grupos: grupos.filter((g) => g.seccion === s) }))
    .filter((x) => x.grupos.length);

  const cerrar = () => {
    setVista("lista");
    onClose();
  };

  return (
    <Dialog open={open} onClose={cerrar} className="relative z-50">
      <DialogBackdrop transition className="fixed inset-0 bg-black/40 md:bg-black/10 transition-opacity duration-200 data-[closed]:opacity-0" />
      <div className="fixed inset-0 flex items-end md:block">
        <DialogPanel
          transition
          className="w-full h-[85dvh] md:h-auto md:max-h-[75vh] md:w-[26rem] md:absolute md:right-4 md:top-16 bg-white rounded-t-2xl md:rounded-xl shadow-xl flex flex-col overflow-hidden transition duration-200 ease-out data-[closed]:translate-y-8 data-[closed]:opacity-0 md:data-[closed]:translate-y-0 md:data-[closed]:-translate-y-2"
        >
          <div className="flex items-center gap-1 px-2 py-2 border-b min-h-[56px]">
            {vista === "preferencias" ? (
              <button
                onClick={() => setVista("lista")}
                className="w-11 h-11 rounded-full flex items-center justify-center text-gray-600 hover:bg-gray-100"
                aria-label="Volver a las notificaciones"
              >
                <ArrowLeftIcon className="w-6 h-6" />
              </button>
            ) : (
              <button
                onClick={() => setVista("preferencias")}
                className="w-11 h-11 rounded-full flex items-center justify-center text-gray-600 hover:bg-gray-100"
                aria-label="Elegir qué avisos recibir"
              >
                <Cog6ToothIcon className="w-6 h-6" />
              </button>
            )}
            <DialogTitle className="flex-1 text-center font-bold">
              {vista === "preferencias" ? "Qué avisos recibir" : "Notificaciones"}
            </DialogTitle>
            <button
              onClick={cerrar}
              className="w-11 h-11 rounded-full flex items-center justify-center text-gray-500 hover:bg-gray-100"
              aria-label="Cerrar"
            >
              <XMarkIcon className="w-6 h-6" />
            </button>
          </div>

          {vista === "preferencias" ? (
            <Preferencias apagados={apagados} onGuardar={onGuardarPreferencias} onVolver={() => setVista("lista")} />
          ) : secciones.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-gray-600">
              <BellSlashIcon className="w-10 h-10 text-gray-400" />
              <p className="mt-2 font-medium">No tenés notificaciones</p>
              <p className="text-sm">Te avisamos cuando haya películas, comentarios o votaciones nuevas.</p>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">
              {secciones.map(({ s, grupos: gs }) => (
                <section key={s} aria-label={s}>
                  <h3 className="sticky top-0 z-10 bg-white px-4 pt-3 pb-1 text-xs font-semibold uppercase tracking-wide text-gray-600">
                    {s}
                  </h3>
                  <ul className="divide-y">
                    {gs.map((g) => (
                      <Aviso
                        key={g.clave}
                        grupo={g}
                        nuevo={g.items.some((x) => nuevas.has(x.id))}
                        movies={movies}
                        userNames={userNames}
                        colorDe={colorDe}
                        onIr={(destino) => {
                          cerrar();
                          onIr(destino);
                        }}
                      />
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </DialogPanel>
      </div>
    </Dialog>
  );
}
