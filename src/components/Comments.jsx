import { useEffect, useState } from "react";
import { TrashIcon, FaceSmileIcon } from "@heroicons/react/24/outline";
import { supabase } from "../supabaseClient";

const MAX = 500;
const EMOJIS = ["👍", "😂", "😱", "🤮"];
const NOMBRE_EMOJI = { "👍": "me gusta", "😂": "risa", "😱": "miedo", "🤮": "asco" };

/** Reacciones rápidas: tocar una ya usada la suma o la quita; el botón abre las 4 opciones. */
function Reacciones({ comentario, currentUser, userNames, onToggle }) {
  const [abierto, setAbierto] = useState(false);
  const lista = comentario.reacciones || [];
  const conteo = EMOJIS.map((e) => {
    const quienes = lista.filter((r) => r.emoji === e).map((r) => r.usuario_id);
    return { emoji: e, quienes, mia: quienes.includes(currentUser?.id) };
  }).filter((x) => x.quienes.length > 0);

  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
      {conteo.map(({ emoji, quienes, mia }) => (
        <button
          key={emoji}
          onClick={() => onToggle(comentario.id, emoji, mia)}
          aria-pressed={mia}
          title={quienes.map((id) => userNames[id] || "Alguien").join(", ")}
          aria-label={`${NOMBRE_EMOJI[emoji]}: ${quienes.length}${mia ? ", incluida la tuya" : ""}`}
          className={`min-h-[32px] px-2 rounded-full text-sm flex items-center gap-1 border ${
            mia ? "bg-blue-50 border-blue-500 text-blue-800" : "bg-gray-100 border-transparent text-gray-700"
          }`}
        >
          <span aria-hidden="true">{emoji}</span> {quienes.length}
        </button>
      ))}
      <div className="relative">
        <button
          onClick={() => setAbierto((v) => !v)}
          aria-expanded={abierto}
          aria-label="Reaccionar"
          className="min-h-[32px] min-w-[32px] px-1.5 rounded-full text-gray-500 hover:bg-gray-100 flex items-center justify-center"
        >
          <FaceSmileIcon className="w-5 h-5" />
        </button>
        {abierto && (
          <div className="absolute left-0 bottom-full mb-1 z-10 flex gap-1 bg-white border rounded-full shadow-lg p-1">
            {EMOJIS.map((e) => {
              const mia = lista.some((r) => r.emoji === e && r.usuario_id === currentUser?.id);
              return (
                <button
                  key={e}
                  onClick={() => {
                    onToggle(comentario.id, e, mia);
                    setAbierto(false);
                  }}
                  aria-label={NOMBRE_EMOJI[e]}
                  aria-pressed={mia}
                  className={`w-10 h-10 rounded-full text-xl flex items-center justify-center hover:bg-gray-100 ${mia ? "bg-blue-50" : ""}`}
                >
                  {e}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function fechaCorta(iso) {
  return new Date(iso).toLocaleDateString("es-AR", { day: "2-digit", month: "short" });
}

function Comentario({ c, autor, esMio, onDelete, onOpenProfile, currentUser, userNames, onToggleReaccion }) {
  const [revelado, setRevelado] = useState(false);
  const oculto = c.spoiler && !revelado && !esMio;
  return (
    <li className="flex gap-3">
      <span className="w-8 h-8 shrink-0 rounded-full bg-gray-200 text-gray-700 text-sm font-semibold flex items-center justify-center">
        {autor?.charAt(0)?.toUpperCase() || "?"}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 text-xs text-gray-500">
          <button onClick={() => onOpenProfile?.(c.usuario_id)} className="font-semibold text-gray-800 hover:underline">
            {autor || "Alguien"}
          </button>
          <span>{fechaCorta(c.created_at)}</span>
          {c.spoiler && (
            <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-700 font-medium">Spoiler</span>
          )}
          {esMio && (
            <button
              onClick={() => onDelete(c.id)}
              className="ml-auto p-2 -m-2 text-gray-400 hover:text-red-600"
              aria-label="Borrar comentario"
            >
              <TrashIcon className="w-4 h-4" />
            </button>
          )}
        </div>
        {oculto ? (
          <button
            onClick={() => setRevelado(true)}
            className="mt-1 w-full text-left text-sm rounded-lg bg-gray-100 px-3 py-2 text-gray-500"
          >
            Tiene spoilers. Tocá para leerlo.
          </button>
        ) : (
          <p className="mt-1 text-sm text-gray-800 whitespace-pre-wrap break-words">{c.texto}</p>
        )}
        <Reacciones comentario={c} currentUser={currentUser} userNames={userNames} onToggle={onToggleReaccion} />
      </div>
    </li>
  );
}

/** Comentarios cortos de una película. Se cargan al abrir la ficha. */
export default function Comments({ movieId, currentUser, userNames, onCountChange, onOpenProfile }) {
  const [lista, setLista] = useState([]);
  const [estado, setEstado] = useState("cargando");
  const [texto, setTexto] = useState("");
  const [spoiler, setSpoiler] = useState(false);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    let cancelado = false;
    setEstado("cargando");
    supabase
      .from("comentarios")
      .select("id, texto, spoiler, created_at, usuario_id, reacciones(id, emoji, usuario_id)")
      .eq("pelicula_id", movieId)
      .order("created_at", { ascending: true })
      .then(({ data, error }) => {
        if (cancelado) return;
        if (error) {
          console.error("Error al cargar comentarios:", error);
          setEstado("error");
          return;
        }
        setLista(data || []);
        setEstado("ok");
      });
    return () => {
      cancelado = true;
    };
  }, [movieId]);

  async function publicar(e) {
    e.preventDefault();
    const limpio = texto.trim();
    if (!limpio || enviando || !currentUser) return;
    setEnviando(true);
    const { data, error } = await supabase
      .from("comentarios")
      .insert({ pelicula_id: movieId, usuario_id: currentUser.id, texto: limpio, spoiler })
      .select("id, texto, spoiler, created_at, usuario_id")
      .single();
    if (data) data.reacciones = [];
    setEnviando(false);
    if (error) {
      console.error("Error al publicar comentario:", error);
      alert("No se pudo publicar el comentario. Probá de nuevo.");
      return;
    }
    const nueva = [...lista, data];
    setLista(nueva);
    onCountChange?.(nueva.length);
    setTexto("");
    setSpoiler(false);
  }

  // Suma o quita una reacción; se ve al instante y se revierte si falla
  async function toggleReaccion(comentarioId, emoji, quitar) {
    const uid = currentUser?.id;
    if (!uid) return;
    const aplicar = (sacar) =>
      setLista((prev) =>
        prev.map((c) =>
          c.id !== comentarioId
            ? c
            : {
                ...c,
                reacciones: sacar
                  ? (c.reacciones || []).filter((r) => !(r.emoji === emoji && r.usuario_id === uid))
                  : [...(c.reacciones || []), { id: `tmp-${emoji}`, emoji, usuario_id: uid }],
              },
        ),
      );
    aplicar(quitar);
    const { error } = quitar
      ? await supabase.from("reacciones").delete().eq("comentario_id", comentarioId).eq("usuario_id", uid).eq("emoji", emoji)
      : await supabase
          .from("reacciones")
          .upsert({ comentario_id: comentarioId, usuario_id: uid, emoji }, { onConflict: "comentario_id,usuario_id,emoji" });
    if (error) {
      console.error("Error con la reacción:", error);
      aplicar(!quitar);
    }
  }

  async function borrar(id) {
    if (!confirm("¿Borrar tu comentario?")) return;
    const { error } = await supabase.from("comentarios").delete().eq("id", id).eq("usuario_id", currentUser.id);
    if (error) {
      console.error("Error al borrar comentario:", error);
      alert("No se pudo borrar el comentario.");
      return;
    }
    const nueva = lista.filter((c) => c.id !== id);
    setLista(nueva);
    onCountChange?.(nueva.length);
  }

  return (
    <section>
      <h3 className="font-semibold mb-3">
        Comentarios{lista.length > 0 && <span className="text-gray-400 font-normal"> · {lista.length}</span>}
      </h3>

      {estado === "cargando" && <p className="text-sm text-gray-400">Cargando…</p>}
      {estado === "error" && <p className="text-sm text-red-600">No se pudieron cargar los comentarios.</p>}
      {estado === "ok" && lista.length === 0 && (
        <p className="text-sm text-gray-500">Todavía nadie comentó. ¿Qué te pareció?</p>
      )}
      {lista.length > 0 && (
        <ul className="space-y-4 mb-4">
          {lista.map((c) => (
            <Comentario
              key={c.id}
              c={c}
              autor={userNames[c.usuario_id]}
              esMio={c.usuario_id === currentUser?.id}
              onDelete={borrar}
              onOpenProfile={onOpenProfile}
              currentUser={currentUser}
              userNames={userNames}
              onToggleReaccion={toggleReaccion}
            />
          ))}
        </ul>
      )}

      <form onSubmit={publicar} className="mt-3">
        <label htmlFor={`comentario-${movieId}`} className="sr-only">Tu comentario</label>
        <textarea
          id={`comentario-${movieId}`}
          value={texto}
          onChange={(e) => setTexto(e.target.value.slice(0, MAX))}
          rows={2}
          placeholder="Escribí un comentario corto…"
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-base sm:text-sm focus:border-blue-500 focus:outline-none resize-y"
        />
        <div className="mt-2 flex items-center gap-3">
          <label className="flex items-center gap-2 text-sm text-gray-600 select-none min-h-[44px]">
            <input
              type="checkbox"
              checked={spoiler}
              onChange={(e) => setSpoiler(e.target.checked)}
              className="w-5 h-5 rounded border-gray-300"
            />
            Tiene spoilers
          </label>
          <span className="ml-auto text-xs text-gray-400">{texto.length}/{MAX}</span>
          <button
            type="submit"
            disabled={!texto.trim() || enviando}
            className="px-4 min-h-[44px] rounded-md bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-40"
          >
            {enviando ? "Publicando…" : "Publicar"}
          </button>
        </div>
      </form>
    </section>
  );
}
