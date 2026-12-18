import { useEffect, useMemo, useRef, useState } from "react";
import { BookmarkIcon } from "@heroicons/react/24/outline";
import { directoresFavoritos } from "../lib/stats";
import { proximosEstrenos, buscarCargada } from "../lib/tmdb";

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
// "2027-12-17" → "17 dic 2027"
const fechaCorta = (iso) => {
  const [a, m, d] = iso.split("-").map(Number);
  return `${d} ${MESES[m - 1]} ${a}`;
};

function nombres(lista) {
  if (lista.length <= 1) return lista.join("");
  return `${lista.slice(0, -1).join(", ")} y ${lista[lista.length - 1]}`;
}

/**
 * Próximos estrenos de los directores que más le gustan al grupo.
 * Se consulta TMDB recién cuando la sección aparece en pantalla.
 */
export default function ProximosEstrenos({ movies, onAdd }) {
  const directores = useMemo(() => directoresFavoritos(movies), [movies]);
  const [estado, setEstado] = useState("esperando"); // esperando | cargando | listo | error
  const [lista, setLista] = useState([]);
  const ref = useRef(null);
  const firma = directores.map((d) => d.nombre).join("|");

  useEffect(() => {
    if (!directores.length || !ref.current) return;
    let cancelado = false;
    const obs = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        obs.disconnect();
        setEstado("cargando");
        proximosEstrenos(directores)
          .then((l) => {
            if (cancelado) return;
            setLista(l);
            setEstado("listo");
          })
          .catch(() => !cancelado && setEstado("error"));
      },
      { rootMargin: "200px" },
    );
    obs.observe(ref.current);
    return () => {
      cancelado = true;
      obs.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firma]);

  // Las que alguien ya cargó en la app no se repiten acá
  const visibles = lista.filter(
    (p) => !buscarCargada(movies, { titulo: p.titulo, tituloOriginal: p.tituloOriginal, anio: p.anio }),
  );

  if (!directores.length) return null;

  return (
    <section ref={ref} aria-labelledby="proximos-estrenos">
      <h2 id="proximos-estrenos" className="text-lg font-bold">Próximos estrenos</h2>
      <p className="text-sm text-gray-600">
        De los directores que más le gustan al grupo: {nombres(directores.slice(0, 4).map((d) => d.nombre))}
        {directores.length > 4 ? " y otros" : ""}.
      </p>

      <div className="mt-3 -mx-4 px-4 md:mx-0 md:px-0 overflow-x-auto no-scrollbar">
        {estado === "listo" && visibles.length === 0 ? (
          <p className="text-sm text-gray-500">No hay estrenos anunciados de estos directores por ahora.</p>
        ) : estado === "error" ? (
          <p className="text-sm text-red-700">No pudimos consultar los estrenos. Probá más tarde.</p>
        ) : (
          <ul className="flex gap-3" aria-busy={estado !== "listo"}>
            {estado !== "listo"
              ? Array.from({ length: 5 }, (_, i) => (
                  <li key={i} className="w-28 shrink-0 animate-pulse">
                    <div className="aspect-[2/3] rounded-lg bg-gray-200" />
                    <div className="h-3 bg-gray-200 rounded mt-2 w-4/5" />
                    <div className="h-3 bg-gray-200 rounded mt-1 w-3/5" />
                  </li>
                ))
              : visibles.slice(0, 20).map((p) => (
                  <li key={p.id} className="w-28 shrink-0">
                    <button
                      onClick={() => onAdd(p.id)}
                      className="w-full text-left"
                      aria-label={`${p.titulo}, de ${p.director}. Agregar a Quiero verla`}
                    >
                      <div className="relative aspect-[2/3] rounded-lg overflow-hidden bg-gray-200 shadow-sm">
                        {p.poster && <img src={p.poster} alt="" loading="lazy" className="w-full h-full object-cover" />}
                        <span className="absolute top-1.5 left-1.5 rounded bg-black/75 text-white text-[11px] font-semibold px-1.5 py-0.5">
                          {p.fecha ? fechaCorta(p.fecha) : "Sin fecha"}
                        </span>
                        <span className="absolute bottom-1.5 right-1.5 w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center shadow">
                          <BookmarkIcon className="w-4 h-4" />
                        </span>
                      </div>
                      <div className="mt-1 text-xs font-semibold leading-tight line-clamp-2">{p.titulo}</div>
                      <div className="text-[11px] text-gray-500 truncate">{p.director}</div>
                    </button>
                  </li>
                ))}
          </ul>
        )}
      </div>
    </section>
  );
}
