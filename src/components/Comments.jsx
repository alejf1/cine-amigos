import { useEffect, useState } from "react";
import { TrashIcon } from "@heroicons/react/24/outline";
import { supabase } from "../supabaseClient";

const MAX = 500;

function fechaCorta(iso) {
  return new Date(iso).toLocaleDateString("es-AR", { day: "2-digit", month: "short" });
}

function Comentario({ c, autor, esMio, onDelete }) {
  const [revelado, setRevelado] = useState(false);
  const oculto = c.spoiler && !revelado && !esMio;
  return (
    <li className="flex gap-3">
      <span className="w-8 h-8 shrink-0 rounded-full bg-gray-200 text-gray-700 text-sm font-semibold flex items-center justify-center">
        {autor?.charAt(0)?.toUpperCase() || "?"}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 text-xs text-gray-500">
          <span className="font-semibold text-gray-800">{autor || "Alguien"}</span>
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
      </div>
    </li>
  );
}

/** Comentarios cortos de una película. Se cargan al abrir la ficha. */
export default function Comments({ movieId, currentUser, userNames, onCountChange }) {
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
      .select("id, texto, spoiler, created_at, usuario_id")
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
