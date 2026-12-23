import { motion } from "framer-motion";
import { EyeIcon, EyeSlashIcon, BookmarkIcon, ChatBubbleOvalLeftIcon } from "@heroicons/react/24/outline";
import { BookmarkIcon as BookmarkSolid, StarIcon } from "@heroicons/react/24/solid";
import StarRating from "./StarRating";
import { generosDe } from "../lib/generos";
import { promedio, quiereVer } from "../lib/stats";

const SIETE_DIAS = 7 * 24 * 60 * 60 * 1000;

export default function MovieCard({
  movie,
  rankPosition = null,
  currentUser,
  userNames = {},
  toggleView,
  updateRating,
  toggleWatchlist,
  onOpen,
  recomendadaPor = [], // nombres de quienes me la recomendaron
}) {
  const uploaderName = movie.agregado_por ? userNames[movie.agregado_por] : null;
  const vistasCount = (movie.vistas || []).filter((v) => v.estado === "vista").length;
  const vistaUsuario = movie.vistas?.find((v) => v.usuario_id === currentUser?.id)?.estado || "no vista";
  const userRating = movie.ratings?.find((r) => r.usuario_id === currentUser?.id)?.rating || 0;
  const loQuiero = quiereVer(movie, currentUser?.id);
  const ratings = movie.ratings || [];
  const ratingsCount = ratings.length;
  const averageRating = ratingsCount ? promedio(movie).toFixed(1) : null;
  const isSingleOneStar = ratingsCount === 1 && ratings[0].rating === 1;
  const comentarios = movie.comentariosCount || 0;
  const esNueva = movie.created_at && Date.now() - new Date(movie.created_at).getTime() < SIETE_DIAS;
  const generos = generosDe(movie).slice(0, 2).join(", ");

  const cardBg =
    vistaUsuario === "vista" ? "ring-2 ring-green-200" : vistasCount === 0 ? "ring-2 ring-yellow-100" : "";

  const handleRating = async (rating) => {
    if (vistaUsuario !== "vista") return;
    if (userRating && userRating !== rating) {
      const mensaje =
        `Ya calificaste esta película con ${userRating} estrella${userRating !== 1 ? "s" : ""}. ` +
        `¿Querés cambiarla a ${rating} estrella${rating !== 1 ? "s" : ""}?`;
      if (!confirm(mensaje)) return;
    }
    await updateRating(movie.id, currentUser.id, rating);
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={`relative rounded-xl overflow-hidden shadow-md bg-white flex flex-col ${cardBg}`}
    >
      <div className="relative aspect-[2/3] bg-gray-200">
        <button
          onClick={() => onOpen(movie)}
          className="absolute inset-0 w-full h-full"
          aria-label={`Abrir ficha de ${movie.titulo}`}
        >
          {movie.poster ? (
            <img src={movie.poster} alt="" loading="lazy" data-poster-id={movie.id} className="w-full h-full object-cover" />
          ) : (
            <span className="w-full h-full flex items-center justify-center text-gray-500 font-semibold p-2 text-center">
              {movie.titulo}
            </span>
          )}
        </button>

        {rankPosition && (
          <div
            className={`pointer-events-none absolute top-2 left-2 min-w-[2rem] h-8 px-2 rounded-full flex items-center justify-center text-sm font-bold shadow-md ${
              rankPosition === 1
                ? "bg-yellow-400 text-yellow-900"
                : rankPosition === 2
                  ? "bg-gray-300 text-gray-800"
                  : rankPosition === 3
                    ? "bg-amber-700 text-white"
                    : "bg-black/70 text-white"
            }`}
          >
            #{rankPosition}
          </div>
        )}
        {!rankPosition && esNueva && (
          <span className="pointer-events-none absolute top-2 left-2 px-2 py-0.5 rounded-full bg-red-600 text-white text-[11px] font-semibold shadow">
            Nueva
          </span>
        )}
        {recomendadaPor.length > 0 && vistaUsuario !== "vista" && (
          <span className="pointer-events-none absolute bottom-2 left-2 right-2 truncate px-2 py-1 rounded-full bg-pink-700 text-white text-[11px] font-semibold shadow">
            💌 Te la recomendó {recomendadaPor.join(" y ")}
          </span>
        )}

        {vistaUsuario !== "vista" && (
          <button
            onClick={() => toggleWatchlist(movie.id)}
            className={`absolute top-1.5 right-1.5 w-10 h-10 rounded-full flex items-center justify-center shadow ${
              loQuiero ? "bg-blue-600 text-white" : "bg-black/50 text-white"
            }`}
            aria-pressed={loQuiero}
            aria-label={loQuiero ? "Quitar de Quiero verla" : "Agregar a Quiero verla"}
            title={loQuiero ? "Está en tu lista Quiero verla" : "Quiero verla"}
          >
            {loQuiero ? <BookmarkSolid className="w-5 h-5" /> : <BookmarkIcon className="w-5 h-5" />}
          </button>
        )}

        {comentarios > 0 && (
          <span className="pointer-events-none absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-black/60 text-white text-xs flex items-center gap-1">
            <ChatBubbleOvalLeftIcon className="w-3.5 h-3.5" /> {comentarios}
          </span>
        )}
      </div>

      <div className="p-2 sm:p-3 flex flex-col flex-1">
        <button onClick={() => onOpen(movie)} className="text-left">
          <div className="flex justify-between items-start gap-2">
            <h3 className="font-semibold text-sm leading-snug line-clamp-2">{movie.titulo}</h3>
            <span className="text-[11px] text-gray-400 whitespace-nowrap">{vistasCount} vistos</span>
          </div>
          <p className="text-xs text-gray-500 truncate">
            {generos}
            {movie.anio ? `${generos ? " · " : ""}${movie.anio}` : ""}
          </p>
          {uploaderName && (
            <p className="text-xs text-gray-400 mt-0.5 truncate">
              Subida por <span className="font-medium text-gray-600">{uploaderName}</span>
            </p>
          )}
        </button>

        <div className="mt-auto pt-2">
          <div className="flex gap-1.5 sm:gap-2">
            <button
              onClick={() => toggleView(movie.id, currentUser?.id, "vista")}
              disabled={!currentUser}
              className={`flex-1 min-h-[40px] rounded-md text-sm flex items-center justify-center gap-1.5 ${
                vistaUsuario === "vista" ? "bg-green-700 text-white" : "bg-gray-100"
              }`}
              title="Marcar como vista"
            >
              <EyeIcon className="w-4 h-4" /> Vi
            </button>
            <button
              onClick={() => toggleView(movie.id, currentUser?.id, "no vista")}
              disabled={!currentUser}
              className={`flex-1 min-h-[40px] rounded-md text-sm flex items-center justify-center gap-1.5 ${
                vistaUsuario === "no vista" ? "bg-red-600 text-white" : "bg-gray-100"
              }`}
              title="Marcar como no vista"
            >
              <EyeSlashIcon className="w-4 h-4" /> No vi
            </button>
          </div>

          <div className="mt-1.5">
            <StarRating
              value={userRating}
              onChange={handleRating}
              disabled={vistaUsuario !== "vista"}
              disabledHint="Solo podés calificar películas que viste"
            />
          </div>

          {ratingsCount > 0 && (
            <button
              onClick={() => onOpen(movie)}
              className="w-full mt-1 min-h-[32px] flex justify-center items-center gap-1 text-xs text-gray-500 hover:text-blue-600"
            >
              <StarIcon className="w-3.5 h-3.5 text-yellow-400" />
              Promedio: <strong className="text-gray-700">{averageRating}</strong> ({ratingsCount})
            </button>
          )}

          {isSingleOneStar && (
            <div className="flex justify-center items-center text-xs text-red-700 mt-1">
              <div className="flex items-center gap-1 bg-red-50 px-2 py-1 rounded">
                <span>🤮</span>
                <span>Posible decepción (Alguien le puso 1 ⭐)</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
