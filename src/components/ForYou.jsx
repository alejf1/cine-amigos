import { useMemo } from "react";
import { StarIcon, BookmarkIcon } from "@heroicons/react/24/solid";
import MiniPoster from "./MiniPoster";
import { paraVos, quiereVer } from "../lib/stats";

/**
 * "Para vos": películas que no viste y que les gustaron a los amigos
 * que más coinciden con vos al puntuar.
 */
export default function ForYou({ movies, users, currentUser, onOpen }) {
  const lista = useMemo(() => paraVos(currentUser.id, users, movies), [currentUser.id, users, movies]);
  if (lista.length === 0) return null;

  return (
    <section className="mb-5" aria-labelledby="para-vos-titulo">
      <div className="flex items-baseline justify-between mb-2">
        <h2 id="para-vos-titulo" className="text-lg font-bold">Para vos</h2>
        <span className="text-xs text-gray-500">Según lo que votan tus amigos más afines</span>
      </div>
      <div className="-mx-4 px-4 md:mx-0 md:px-0 overflow-x-auto no-scrollbar">
        <div className="flex gap-3">
          {lista.map(({ movie, motivo, fans }) => (
            <MiniPoster key={movie.id} movie={movie} onOpen={onOpen} className="w-28 sm:w-32">
              <div className="text-[11px] text-gray-600 mt-0.5 leading-tight">
                <span className="flex items-center gap-0.5">
                  {motivo.usuario.nombre} le puso {motivo.rating}
                  <StarIcon className="w-3 h-3 text-yellow-400 shrink-0" />
                </span>
                <span className="text-gray-500">
                  {motivo.porcentaje}% afín{fans > 1 ? ` · y ${fans - 1} más` : ""}
                </span>
                {quiereVer(movie, currentUser.id) && (
                  <span className="flex items-center gap-0.5 text-blue-700">
                    <BookmarkIcon className="w-3 h-3" /> En tu lista
                  </span>
                )}
              </div>
            </MiniPoster>
          ))}
        </div>
      </div>
    </section>
  );
}
