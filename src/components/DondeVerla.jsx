import { useEffect, useState } from "react";
import { ArrowTopRightOnSquareIcon } from "@heroicons/react/24/outline";
import { dondeVer } from "../lib/plataformas";

function Grupo({ titulo, items }) {
  if (!items.length) return null;
  return (
    <div>
      <h4 className="text-xs font-semibold text-gray-600 uppercase tracking-wide">{titulo}</h4>
      <ul className="mt-2 flex flex-wrap gap-2">
        {items.map((p) => (
          <li key={p.id}>
            <a
              href={p.link}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] flex items-center gap-2 rounded-xl border border-gray-200 bg-white pl-1.5 pr-3 py-1.5 hover:bg-gray-50"
            >
              {p.logo ? (
                <img src={p.logo} alt="" className="w-8 h-8 rounded-lg" loading="lazy" />
              ) : (
                <span className="w-8 h-8 rounded-lg bg-gray-200" />
              )}
              <span className="text-sm font-medium text-gray-900">{p.nombre}</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** "Dónde verla en Argentina": suscripción, gratis y alquiler/compra. */
export default function DondeVerla({ movie, onTmdbId, onDatos }) {
  const [estado, setEstado] = useState({ cargando: true });

  useEffect(() => {
    let vigente = true;
    setEstado({ cargando: true });
    dondeVer(movie, onTmdbId)
      .then((d) => {
        if (!vigente) return;
        setEstado({ datos: d });
        onDatos?.(d); // queda guardado para los filtros de plataforma
      })
      .catch(() => vigente && setEstado({ error: true }));
    return () => {
      vigente = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sólo cuando cambia la película
  }, [movie.id, movie.tmdb_id, movie.titulo, movie.anio]);

  const d = estado.datos;
  const nada = d && d.tmdbId && !d.suscripcion.length && !d.gratis.length && !d.alquiler.length;
  const buscarJW = `https://www.justwatch.com/ar/buscar?q=${encodeURIComponent(movie.titulo_original || movie.titulo)}`;

  return (
    <section aria-labelledby="donde-verla">
      <h3 id="donde-verla" className="font-semibold">Dónde verla en Argentina</h3>

      {estado.cargando && (
        <div className="mt-2 flex gap-2 animate-pulse" aria-label="Buscando plataformas">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-11 w-28 rounded-xl bg-gray-200" />
          ))}
        </div>
      )}

      {estado.error && (
        <p className="mt-1 text-sm text-gray-600">
          No pudimos consultar las plataformas ahora.{" "}
          <a href={buscarJW} target="_blank" rel="noopener noreferrer" className="text-blue-700 font-medium underline">
            Buscarla en JustWatch
          </a>
        </p>
      )}

      {d && !d.tmdbId && (
        <p className="mt-1 text-sm text-gray-600">
          No pudimos identificar esta película con seguridad.{" "}
          <a href={buscarJW} target="_blank" rel="noopener noreferrer" className="text-blue-700 font-medium underline">
            Buscarla en JustWatch
          </a>
        </p>
      )}

      {nada && (
        <p className="mt-1 text-sm text-gray-600">
          Por ahora no está en ninguna plataforma de Argentina.
        </p>
      )}

      {d && d.tmdbId && !nada && (
        <div className="mt-2 space-y-3">
          <Grupo titulo="Incluida en" items={d.suscripcion} />
          <Grupo titulo="Gratis" items={d.gratis} />
          <Grupo titulo="Para alquilar o comprar" items={d.alquiler} />
        </div>
      )}

      {d && d.tmdbId && (
        <a
          href={d.link}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 inline-flex items-center gap-1 text-xs text-gray-600 underline decoration-gray-300 min-h-[32px]"
        >
          Datos de JustWatch, pueden tener demoras <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5" />
        </a>
      )}
    </section>
  );
}
