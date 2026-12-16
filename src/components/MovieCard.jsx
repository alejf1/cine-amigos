import { motion } from "framer-motion";
import { TrashIcon, EyeIcon, EyeSlashIcon, PencilIcon, StarIcon, XMarkIcon, ClockIcon } from "@heroicons/react/24/outline";
import { useCallback, useState } from "react";
import RatingHistoryModal from "./RatingHistoryModal";
import WatchProviders from "./WatchProviders";

export default function MovieCard({ movie, rankPosition = null, currentUser, userNames = {}, toggleView, onDelete, onEdit, updateRating, deleteRating, saveTmdbId }) {
  const uploaderName = movie.agregado_por ? userNames[movie.agregado_por] : null;
  const vistasCount = (movie.vistas || []).filter(v => v.estado === "vista").length;
  const vistaUsuario = movie.vistas?.find(v => v.usuario_id === currentUser?.id)?.estado || "no vista";
  const userRating = movie.ratings?.find(r => r.usuario_id === currentUser?.id)?.rating;
  const isOwner = movie.agregado_por === currentUser?.id;
  const [showDetails, setShowDetails] = useState(false);
  const [showRatingsModal, setShowRatingsModal] = useState(false); // 👈 nuevo estado

  const cardBg =
    vistaUsuario === "vista"
      ? "ring-2 ring-green-200"
      : vistasCount === 0
      ? "ring-2 ring-yellow-100"
      : "bg-white";

  const handleRating = async (rating) => {
    if (vistaUsuario !== "vista") {
      alert("¡Primero tenés que marcar que viste la película para poder calificarla! 😊");
      return;
    }
    
    if (userRating && userRating !== rating) {
      const mensaje = `Ya calificaste esta película con ${userRating} estrella${userRating !== 1 ? 's' : ''}. ` +
                     `¿Querés cambiarla a ${rating} estrella${rating !== 1 ? 's' : ''}?`;
      
      if (!confirm(mensaje)) {
        return;
      }
    }
    
    try {
      await updateRating(movie.id, currentUser.id, rating);
      console.log(`¡Película calificada con ${rating} estrella${rating !== 1 ? 's' : ''}! ⭐`);
    } catch (error) {
      console.error('Error al guardar la calificación:', error);
      alert('Hubo un error al guardar tu calificación. Intentá de nuevo.');
    }
  };

  const [showHistory, setShowHistory] = useState(false);
  const [quitando, setQuitando] = useState(false);
  const closeHistory = useCallback(() => setShowHistory(false), []);

  // Deshacer: deja la película sin puntuar. Se puede recuperar desde el historial.
  const handleRemoveRating = async () => {
    if (!deleteRating || quitando) return;
    setQuitando(true);
    const ok = await deleteRating(movie.id, currentUser.id);
    setQuitando(false);
    if (!ok) {
      alert("No se pudo quitar la puntuación. Probá de nuevo en un rato.");
    }
  };

  // Restaurar desde el historial: sin pedir confirmación, porque el cambio
  // también queda registrado y se puede volver atrás.
  const handleRestore = async (valor) => {
    await updateRating(movie.id, currentUser.id, valor);
  };

  const ratings = movie.ratings || [];
  const ratingsCount = ratings.length;
  const averageRating = ratingsCount > 0 ? (ratings.reduce((sum, r) => sum + r.rating, 0) / ratingsCount).toFixed(1) : 0;
  
  // Nueva lógica para advertencia de "tomate podrido"
  const isSingleOneStar = ratingsCount === 1 && ratings[0].rating === 1;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      className={`relative rounded-xl overflow-hidden shadow-md ${cardBg}`}
    >
      <div
        className="aspect-[2/3] bg-gray-200 flex items-end cursor-pointer relative"
        onClick={() => setShowDetails(!showDetails)}
      >
        {rankPosition && !showDetails && (
          <div
            className={`absolute top-2 left-2 z-10 min-w-[2rem] h-8 px-2 rounded-full flex items-center justify-center text-sm font-bold shadow-md ${
              rankPosition === 1
                ? "bg-yellow-400 text-yellow-900"
                : rankPosition === 2
                  ? "bg-gray-300 text-gray-800"
                  : rankPosition === 3
                    ? "bg-amber-600 text-white"
                    : "bg-black/70 text-white"
            }`}
          >
            #{rankPosition}
          </div>
        )}
        {movie.poster ? (
          <img src={movie.poster} alt={movie.titulo} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-500 font-semibold">
            {movie.titulo}
          </div>
        )}
        {showDetails && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.2, ease: "easeInOut" }}
            className="absolute inset-0 bg-black/90 text-white flex flex-col rounded-xl"
          >
            {/* Sección fija: Título, Director, Duración */}
            <div className="p-3 sm:p-4 bg-black/95 border-b border-gray-700">
              <h4 className="text-lg font-bold">Detalles</h4>
              <p className="text-sm mt-1">
                <strong>Director:</strong> {movie.director || 'Desconocido'}
              </p>
              <p className="text-sm">
                <strong>Duración:</strong> {movie.duracion ? `${movie.duracion} min` : 'N/A'}
              </p>
            </div>
            {/* Sección con scroll: Dónde verla y Sinopsis */}
            <div className="flex-1 overflow-y-auto p-3 sm:p-4">
              <WatchProviders
                movie={movie}
                onTmdbIdFound={(tmdbId) => saveTmdbId?.(movie.id, tmdbId)}
              />
              <p className="text-sm">
                <strong>Sinopsis:</strong> {movie.sinopsis || 'Sin sinopsis disponible'}
              </p>
            </div>
          </motion.div>
        )}
      </div>

      <div className="p-2 sm:p-3 bg-white">
        <div className="flex justify-between items-start gap-2">
          <div>
            <h3 className="font-semibold text-sm">{movie.titulo}</h3>
            <p className="text-xs text-gray-500">
              {movie.genero}
              {movie.anio ? ` · ${movie.anio}` : ""}
            </p>
            {uploaderName && (
              <p className="text-xs text-gray-400 mt-0.5">
                Subida por <span className="font-medium text-gray-600">{uploaderName}</span>
              </p>
            )}
          </div>

          <div className="text-xs text-gray-400">
            <div>{vistasCount} vistos</div>
          </div>
        </div>

        <div className="mt-3 flex gap-2">
          <button
            onClick={() => toggleView(movie.id, currentUser?.id, "vista")}
            disabled={!currentUser}
            className={`flex-1 py-2 rounded-md text-sm flex items-center justify-center gap-2 ${
              vistaUsuario === "vista" ? "bg-green-600 text-white" : "bg-gray-100"
            } ${!currentUser ? "opacity-50 cursor-not-allowed" : ""}`}
            title="Marcar como vista"
          >
            <EyeIcon className="w-4 h-4" /> Vi
          </button>

          <button
            onClick={() => toggleView(movie.id, currentUser?.id, "no vista")}
            disabled={!currentUser}
            className={`flex-1 py-2 rounded-md text-sm flex items-center justify-center gap-2 ${
              vistaUsuario === "no vista" ? "bg-red-500 text-white" : "bg-gray-100"
            } ${!currentUser ? "opacity-50 cursor-not-allowed" : ""}`}
            title="Marcar como no vista"
          >
            <EyeSlashIcon className="w-4 h-4" /> No vi
          </button>
        </div>

        <div className="mt-2 space-y-2">
          <div className="flex justify-center items-center gap-2">
            {isOwner ? (
              <>
                <button
                  onClick={() => onEdit(movie)}
                  className="text-blue-600 hover:text-blue-800 flex items-center gap-1 text-sm px-2 py-1 rounded hover:bg-blue-50"
                  title="Editar película"
                >
                  <PencilIcon className="w-4 h-4" /> Editar
                </button>
                <button
                  onClick={() => onDelete(movie.id)}
                  className="text-red-600 hover:text-red-800 flex items-center gap-1 text-sm px-2 py-1 rounded hover:bg-red-50"
                  title="Eliminar película"
                >
                  <TrashIcon className="w-4 h-4" /> Eliminar
                </button>
              </>
            ) : null}
          </div>

          <div className="flex justify-center items-center pb-1">
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  onClick={() => handleRating(star)}
                  disabled={vistaUsuario !== "vista"}
                  className={`
                    p-1 rounded transition-all duration-200 flex items-center justify-center
                    ${
                      vistaUsuario !== "vista"
                        ? "text-gray-300 cursor-not-allowed opacity-50"
                        : userRating >= star
                          ? "text-yellow-400 hover:text-yellow-500 cursor-pointer shadow-sm"
                          : "text-gray-400 hover:text-yellow-400 cursor-pointer"
                    }
                  `}
                  title={
                    vistaUsuario !== "vista"
                      ? "Solo podés calificar películas que viste"
                      : `Calificar con ${star} estrella${star !== 1 ? 's' : ''}`
                  }
                >
                  <StarIcon
                    className={`
                      w-4 h-4 transition-all duration-200
                      ${
                        vistaUsuario !== "vista"
                          ? "stroke-gray-300 opacity-50"
                          : userRating >= star
                            ? "fill-current stroke-yellow-400"
                            : "stroke-gray-400"
                      }
                    `}
                  />
                </button>
              ))}
              
              {userRating > 0 && (
                <span className="text-xs text-gray-600 font-medium ml-1">
                  ({userRating})
                </span>
              )}
            </div>
          </div>

          {(userRating > 0 || vistaUsuario === "vista") && (
            <div className="flex justify-center items-center gap-3 text-xs pb-1">
              {userRating > 0 && (
                <button
                  onClick={handleRemoveRating}
                  disabled={quitando}
                  className="flex items-center gap-0.5 text-gray-500 hover:text-red-600 disabled:opacity-50 py-1"
                  title="Quitar tu puntuación y dejar la película sin puntuar"
                >
                  <XMarkIcon className="w-3.5 h-3.5" />
                  {quitando ? "Quitando…" : "Quitar puntuación"}
                </button>
              )}
              <button
                onClick={() => setShowHistory(true)}
                className="flex items-center gap-0.5 text-gray-500 hover:text-blue-600 py-1"
                title="Ver tus puntuaciones anteriores"
              >
                <ClockIcon className="w-3.5 h-3.5" /> Historial
              </button>
            </div>
          )}

          {ratingsCount > 0 && (
            <div className="flex justify-center items-center text-xs text-gray-500">
              <div className="flex items-center gap-1">
                <StarIcon className="w-3 h-3 text-yellow-400 fill-current" />
                <span>Promedio: {averageRating} ({ratingsCount})</span>
                <button
                  onClick={() => setShowRatingsModal(true)}
                  className="ml-2 text-blue-600 hover:underline"
                >
                  Ver
                </button>
              </div>
            </div>
          )}

          {/* Nueva advertencia para single 1-star rating */}
          {isSingleOneStar && (
            <div className="flex justify-center items-center text-xs text-red-500">
              <div className="flex items-center gap-1 bg-red-50 px-2 py-1 rounded">
                <span>🤮</span> {/* Emoji nauses */}
                <span>Posible decepción (Alguien le puso 1 ⭐)</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {showHistory && (
        <RatingHistoryModal
          movie={movie}
          userId={currentUser?.id}
          currentRating={userRating}
          onRestore={handleRestore}
          onClose={closeHistory}
        />
      )}

      {/* Modal de calificaciones */}
      {showRatingsModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-lg p-4 w-full max-w-sm">
            <h3 className="text-lg font-semibold mb-3">Calificaciones</h3>
            <ul className="space-y-1 text-sm max-h-64 overflow-y-auto pr-1">
              {ratings.map((r) => (
                <li key={r.usuario_id} className="flex justify-between">
                  <span>{r.usuarios?.nombre || userNames[r.usuario_id] || "Anónimo"}</span>
                  <span>{r.rating} ⭐</span>
                </li>
              ))}
            </ul>
            <div className="flex justify-end mt-4">
              <button
                onClick={() => setShowRatingsModal(false)}
                className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 text-sm"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}

