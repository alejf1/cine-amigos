/** Póster chico con título, que abre la ficha al tocarlo. */
export default function MiniPoster({ movie, onOpen, children, className = "w-24", sinTitulo = false }) {
  return (
    <button onClick={() => onOpen(movie)} className={`${className} shrink-0 text-left self-start`} aria-label={sinTitulo ? movie.titulo : undefined}>
      <div className="aspect-[2/3] rounded-lg overflow-hidden bg-gray-200 shadow-sm">
        {movie.poster ? (
          <img src={movie.poster} alt="" loading="lazy" data-poster-id={movie.id} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-[11px] text-gray-500 p-1 text-center">
            {movie.titulo}
          </div>
        )}
      </div>
      {!sinTitulo && <div className="mt-1 text-xs font-medium leading-tight line-clamp-2">{movie.titulo}</div>}
      {children}
    </button>
  );
}
