import { useEffect, useState } from "react";
import { getWatchProviders, LOGO_BASE } from "../lib/watchProviders";

function Logos({ titulo, proveedores }) {
  if (!proveedores.length) return null;
  return (
    <div className="mt-1.5">
      <div className="text-[11px] uppercase tracking-wide text-gray-400">{titulo}</div>
      <div className="flex flex-wrap gap-1.5 mt-1">
        {proveedores.map((p) => (
          <img
            key={p.provider_id}
            src={`${LOGO_BASE}${p.logo_path}`}
            alt={p.provider_name}
            title={p.provider_name}
            loading="lazy"
            className="w-8 h-8 rounded-md bg-white"
          />
        ))}
      </div>
    </div>
  );
}

/**
 * "Dónde verla": plataformas en Argentina para una película.
 * Se consulta recién cuando se abre la ficha.
 */
export default function WatchProviders({ movie, onTmdbIdFound }) {
  const [estado, setEstado] = useState({ tipo: "cargando" });

  useEffect(() => {
    let cancelado = false;
    setEstado({ tipo: "cargando" });
    getWatchProviders(movie, onTmdbIdFound)
      .then((data) => !cancelado && setEstado({ tipo: "ok", data }))
      .catch((err) => {
        console.error("Error al consultar plataformas:", err);
        if (!cancelado) setEstado({ tipo: "error" });
      });
    return () => {
      cancelado = true;
    };
    // Sólo se vuelve a consultar si cambia la película (no al guardar su tmdb_id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [movie.id, movie.titulo, movie.anio]);

  let contenido;
  if (estado.tipo === "cargando") {
    contenido = <p className="text-xs text-gray-400 mt-1">Buscando…</p>;
  } else if (estado.tipo === "error") {
    contenido = <p className="text-xs text-gray-400 mt-1">No se pudo consultar ahora.</p>;
  } else if (!estado.data) {
    contenido = <p className="text-xs text-gray-400 mt-1">No encontramos la película en TMDB.</p>;
  } else {
    const { suscripcion, gratis, alquilerCompra, link } = estado.data;
    const hayAlgo = suscripcion.length || gratis.length || alquilerCompra.length;
    contenido = hayAlgo ? (
      <>
        <Logos titulo="Incluida en" proveedores={suscripcion} />
        <Logos titulo="Gratis" proveedores={gratis} />
        <Logos titulo="Alquiler o compra" proveedores={alquilerCompra} />
        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block mt-2 text-xs text-blue-300 hover:text-blue-200 underline"
        >
          Ver opciones
        </a>
      </>
    ) : (
      <p className="text-xs text-gray-400 mt-1">
        No está en plataformas de streaming en Argentina por ahora.
      </p>
    );
  }

  return (
    // Los toques acá adentro no cierran la ficha
    <div className="mb-3" onClick={(e) => e.stopPropagation()}>
      <div className="text-sm font-bold">Dónde verla</div>
      {contenido}
      <div className="text-[10px] text-gray-500 mt-1">Datos de JustWatch</div>
    </div>
  );
}
