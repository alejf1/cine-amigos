import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckIcon, ArrowPathIcon, ShareIcon, TrophyIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { supabase } from "../supabaseClient";
import ModoCine from "./ModoCine";
import { formatearDuracion } from "../lib/generos";

const DOS_DIAS = 2 * 24 * 60 * 60 * 1000;
const MAX_OPCIONES = 4;

/** Ganadora: la más votada; si empatan, la que se propuso primero. */
function ganadora(opciones, votos) {
  let mejor = null;
  for (const o of opciones) {
    const n = votos.filter((v) => v.pelicula_id === o.pelicula_id).length;
    if (!mejor || n > mejor.n) mejor = { pelicula_id: o.pelicula_id, n };
  }
  return mejor;
}

/**
 * Noche de cine: alguien propone de 2 a 4 películas, cada uno vota una y,
 * al cerrar, se ve la ganadora. Se muestra la votación más reciente
 * (abierta, o cerrada hace menos de dos días).
 */
export default function MovieNight({ movies, users, currentUser, userNames, candidatas, onOpen }) {
  const [noche, setNoche] = useState(null);
  const [estado, setEstado] = useState("cargando");
  const [armando, setArmando] = useState(false);
  const [elegidas, setElegidas] = useState([]);
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState("");
  const [revelacion, setRevelacion] = useState(null); // { conSonido } mientras se muestra el Modo cine

  // Si se cerró hace poco y en este dispositivo todavía no se vio la revelación, se muestra una vez
  useEffect(() => {
    if (!noche?.cerrada_en) return;
    const clave = `revelacion-${noche.id}`;
    let vista = false;
    try {
      vista = !!localStorage.getItem(clave);
      localStorage.setItem(clave, "1");
    } catch {
      /* sin almacenamiento */
    }
    if (!vista && Date.now() - Date.parse(noche.cerrada_en) < 12 * 60 * 60 * 1000) setRevelacion({ conSonido: false });
  }, [noche?.id, noche?.cerrada_en]);

  const porId = useMemo(() => Object.fromEntries(movies.map((m) => [m.id, m])), [movies]);

  const cargar = useCallback(async () => {
    const { data, error } = await supabase
      .from("noches")
      .select("id, creada_por, created_at, cerrada_en, noche_opciones(id, pelicula_id), noche_votos(id, usuario_id, pelicula_id)")
      .order("created_at", { ascending: false })
      .limit(1);
    if (error) {
      console.error("Error al cargar la votación:", error);
      setEstado("error");
      return;
    }
    const n = data?.[0];
    const vigente = n && (!n.cerrada_en || Date.now() - Date.parse(n.cerrada_en) < DOS_DIAS);
    setNoche(vigente ? n : null);
    setEstado("ok");
  }, []);

  useEffect(() => {
    cargar();
    // Al volver a la app (por ejemplo, desde WhatsApp) se actualizan los votos
    const alVolver = () => document.visibilityState === "visible" && cargar();
    document.addEventListener("visibilitychange", alVolver);
    return () => document.removeEventListener("visibilitychange", alVolver);
  }, [cargar]);

  function alternar(id) {
    setElegidas((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= MAX_OPCIONES ? prev : [...prev, id],
    );
  }

  async function crear() {
    if (elegidas.length < 2 || enviando) return;
    setEnviando(true);
    try {
      // Si había una abierta, se cierra: hay una sola votación a la vez
      if (noche && !noche.cerrada_en) {
        await supabase.from("noches").update({ cerrada_en: new Date().toISOString() }).eq("id", noche.id);
      }
      const { data: nueva, error } = await supabase
        .from("noches")
        .insert({ creada_por: currentUser.id })
        .select("id")
        .single();
      if (error) throw error;
      const { error: e2 } = await supabase
        .from("noche_opciones")
        .insert(elegidas.map((pelicula_id) => ({ noche_id: nueva.id, pelicula_id })));
      if (e2) throw e2;
      setArmando(false);
      setElegidas([]);
      await cargar();
    } catch (err) {
      console.error("Error al crear la votación:", err);
      alert("No se pudo crear la votación. Probá de nuevo.");
    }
    setEnviando(false);
  }

  async function votar(pelicula_id) {
    if (!noche || noche.cerrada_en) return;
    const previo = noche.noche_votos;
    // Se ve al instante; si falla, vuelve atrás
    setNoche((n) => ({
      ...n,
      noche_votos: [...n.noche_votos.filter((v) => v.usuario_id !== currentUser.id), { id: "tmp", usuario_id: currentUser.id, pelicula_id }],
    }));
    const { error } = await supabase
      .from("noche_votos")
      .upsert({ noche_id: noche.id, usuario_id: currentUser.id, pelicula_id }, { onConflict: "noche_id,usuario_id" });
    if (error) {
      console.error("Error al votar:", error);
      setNoche((n) => ({ ...n, noche_votos: previo }));
      alert("No se pudo registrar tu voto.");
    }
  }

  async function cerrar() {
    if (!noche) return;
    const { error } = await supabase.from("noches").update({ cerrada_en: new Date().toISOString() }).eq("id", noche.id);
    if (error) return alert("No se pudo cerrar la votación.");
    try {
      localStorage.setItem(`revelacion-${noche.id}`, "1");
    } catch {
      /* sin almacenamiento */
    }
    setRevelacion({ conSonido: true }); // lo tocó esta persona: puede sonar el redoble
    cargar();
  }

  async function compartir() {
    const url = `${window.location.origin}/#/quevemos`;
    const titulos = noche.noche_opciones.map((o) => porId[o.pelicula_id]?.titulo).filter(Boolean);
    const texto = `🎬 Noche de cine: ¿qué vemos? ${titulos.join(" / ")}. Votá acá:`;
    try {
      if (navigator.share) return await navigator.share({ title: "Noche de cine", text: texto, url });
      await navigator.clipboard.writeText(`${texto} ${url}`);
      setAviso("Link copiado");
    } catch (err) {
      if (err?.name !== "AbortError") setAviso("No se pudo compartir");
    }
    setTimeout(() => setAviso(""), 2500);
  }

  if (estado === "cargando") return null;

  // ---------- Armando una votación nueva ----------
  if (armando) {
    const opciones = candidatas.slice(0, 12);
    return (
      <section id="noche-de-cine" className="scroll-mt-20 bg-white rounded-2xl shadow-md p-4 space-y-3" aria-labelledby="armar-noche">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 id="armar-noche" className="text-lg font-bold">Armar una votación</h2>
            <p className="text-sm text-gray-500">
              Elegí de 2 a {MAX_OPCIONES} películas. Son las mejores opciones para quienes elegiste arriba.
            </p>
          </div>
          <button
            onClick={() => setArmando(false)}
            className="w-11 h-11 shrink-0 rounded-full flex items-center justify-center text-gray-500 hover:bg-gray-100"
            aria-label="Cancelar"
          >
            <XMarkIcon className="w-6 h-6" />
          </button>
        </div>
        {opciones.length < 2 ? (
          <p className="text-sm text-gray-500">No hay suficientes películas con estos filtros. Probá cambiar las personas o el género.</p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {opciones.map(({ movie }) => {
              const marcada = elegidas.includes(movie.id);
              const lleno = !marcada && elegidas.length >= MAX_OPCIONES;
              return (
                <li key={movie.id}>
                  <button
                    onClick={() => alternar(movie.id)}
                    disabled={lleno}
                    aria-pressed={marcada}
                    className={`w-full min-h-[56px] flex items-center gap-3 px-3 py-2 text-left disabled:opacity-40 ${
                      marcada ? "bg-blue-50" : "hover:bg-gray-50"
                    }`}
                  >
                    <span
                      className={`w-6 h-6 shrink-0 rounded-md border-2 flex items-center justify-center ${
                        marcada ? "bg-blue-600 border-blue-600 text-white" : "border-gray-300"
                      }`}
                    >
                      {marcada && <CheckIcon className="w-4 h-4" />}
                    </span>
                    <span className="w-9 shrink-0 aspect-[2/3] rounded overflow-hidden bg-gray-200">
                      {movie.poster && <img src={movie.poster} alt="" loading="lazy" className="w-full h-full object-cover" />}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-medium leading-snug">{movie.titulo}</span>
                      <span className="text-xs text-gray-500">
                        {[movie.anio, formatearDuracion(movie.duracion)].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <button
          onClick={crear}
          disabled={elegidas.length < 2 || enviando}
          className="w-full min-h-[48px] rounded-md bg-blue-600 text-white font-medium hover:bg-blue-700 disabled:opacity-40"
        >
          {enviando ? "Creando…" : `Crear votación${elegidas.length ? ` con ${elegidas.length}` : ""}`}
        </button>
      </section>
    );
  }

  // ---------- Sin votación vigente ----------
  if (!noche) {
    return (
      <section id="noche-de-cine" className="scroll-mt-20 bg-white rounded-2xl shadow-sm p-4 flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex-1">
          <h2 className="font-bold">Noche de cine</h2>
          <p className="text-sm text-gray-500">¿No se ponen de acuerdo? Proponé 2 a 4 películas y que cada uno vote.</p>
        </div>
        <button
          onClick={() => setArmando(true)}
          className="min-h-[44px] px-4 rounded-md bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
        >
          Armar votación
        </button>
      </section>
    );
  }

  // ---------- Votación vigente ----------
  const votos = noche.noche_votos || [];
  const miVoto = votos.find((v) => v.usuario_id === currentUser.id)?.pelicula_id;
  const cerrada = !!noche.cerrada_en;
  const gana = ganadora(noche.noche_opciones, votos);
  const faltan = users.filter((u) => !votos.some((v) => v.usuario_id === u.id)).map((u) => u.nombre);
  const pelGanadora = cerrada && gana ? porId[gana.pelicula_id] : null;

  return (
    <section id="noche-de-cine" className="scroll-mt-20 bg-white rounded-2xl shadow-md p-4 space-y-3" aria-labelledby="noche-titulo">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 id="noche-titulo" className="text-lg font-bold">Noche de cine {cerrada ? "· cerrada" : "· votación abierta"}</h2>
          <p className="text-sm text-gray-500">
            La armó {userNames[noche.creada_por] || "alguien"}.{" "}
            {cerrada ? "" : faltan.length ? `Falta que voten: ${faltan.join(", ")}.` : "Ya votaron todos."}
          </p>
        </div>
        <button
          onClick={cargar}
          className="w-11 h-11 shrink-0 rounded-full flex items-center justify-center text-gray-500 hover:bg-gray-100"
          aria-label="Actualizar votos"
          title="Actualizar votos"
        >
          <ArrowPathIcon className="w-5 h-5" />
        </button>
      </div>

      {pelGanadora && (
        <button
          onClick={() => onOpen(pelGanadora)}
          className="w-full flex items-center gap-3 rounded-xl bg-amber-50 border border-amber-300 p-3 text-left"
        >
          <TrophyIcon className="w-8 h-8 text-amber-700 shrink-0" />
          <span>
            <span className="block text-xs uppercase tracking-wide font-semibold text-amber-700">Ganó</span>
            <span className="block font-bold">{pelGanadora.titulo}</span>
            <span className="text-sm text-gray-600">
              {gana.n} voto{gana.n !== 1 ? "s" : ""} · tocá para ver la ficha
            </span>
          </span>
        </button>
      )}

      <ul className="space-y-2">
        {noche.noche_opciones.map((o) => {
          const m = porId[o.pelicula_id];
          if (!m) return null;
          const quienes = votos.filter((v) => v.pelicula_id === o.pelicula_id).map((v) => userNames[v.usuario_id] || "?");
          const pct = votos.length ? (quienes.length / votos.length) * 100 : 0;
          const mio = miVoto === o.pelicula_id;
          return (
            <li key={o.id} className={`rounded-xl border p-2 flex gap-3 items-center ${mio ? "border-blue-500 bg-blue-50" : ""}`}>
              <button onClick={() => onOpen(m)} className="w-12 shrink-0 aspect-[2/3] rounded overflow-hidden bg-gray-200" aria-label={`Abrir ficha de ${m.titulo}`}>
                {m.poster && <img src={m.poster} alt="" loading="lazy" className="w-full h-full object-cover" />}
              </button>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold leading-snug">{m.titulo}</div>
                <div className="h-2 rounded-full bg-gray-100 mt-1.5 overflow-hidden">
                  <div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${pct}%` }} />
                </div>
                <div className="text-xs text-gray-600 mt-1">
                  {quienes.length ? `${quienes.length} · ${quienes.join(", ")}` : "Sin votos"}
                </div>
              </div>
              {!cerrada && (
                <button
                  onClick={() => votar(o.pelicula_id)}
                  aria-pressed={mio}
                  className={`shrink-0 min-h-[44px] min-w-[76px] px-3 rounded-md text-sm font-medium ${
                    mio ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-800 hover:bg-gray-200"
                  }`}
                >
                  {mio ? "Tu voto" : "Votar"}
                </button>
              )}
            </li>
          );
        })}
      </ul>

      <div className="flex flex-wrap gap-2">
        <button
          onClick={compartir}
          className="min-h-[44px] px-4 rounded-md bg-gray-100 text-gray-800 text-sm font-medium hover:bg-gray-200 flex items-center gap-2"
        >
          <ShareIcon className="w-5 h-5" /> {aviso || "Mandar al grupo"}
        </button>
        {!cerrada && (
          <button
            onClick={cerrar}
            className="min-h-[44px] px-4 rounded-md bg-gray-900 text-white text-sm font-medium hover:bg-black"
          >
            Cerrar y ver ganadora
          </button>
        )}
        {cerrada && pelGanadora && (
          <button
            onClick={() => setRevelacion({ conSonido: true })}
            className="min-h-[44px] px-4 rounded-md bg-gray-100 text-gray-800 text-sm font-medium hover:bg-gray-200"
          >
            Ver la revelación
          </button>
        )}
        {cerrada && (
          <button
            onClick={() => setArmando(true)}
            className="min-h-[44px] px-4 rounded-md bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
          >
            Nueva votación
          </button>
        )}
      </div>

      <ModoCine
        open={!!revelacion && cerrada}
        onClose={() => setRevelacion(null)}
        pelicula={pelGanadora}
        votos={gana?.n || 0}
        total={votos.length}
        conSonido={revelacion?.conSonido}
        onVerFicha={(m) => {
          setRevelacion(null);
          onOpen(m);
        }}
      />
    </section>
  );
}
