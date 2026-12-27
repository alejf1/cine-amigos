import { useEffect, useMemo, useRef, useState } from "react";
import { geoNaturalEarth1, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import mundo from "world-atlas/countries-110m.json";
import paisesISO from "i18n-iso-countries";
import { MagnifyingGlassMinusIcon } from "@heroicons/react/24/outline";
import MiniPoster from "./MiniPoster";
import { porPais, nombrePais, bandera } from "../lib/paises";

const W = 800;
const H = 420;

// Países del mapa (sin la Antártida), con su código de 2 letras
const PAISES = feature(mundo, mundo.objects.countries)
  .features.filter((f) => f.id !== "010")
  .map((f) => ({ ...f, iso: paisesISO.numericToAlpha2(f.id) || null }));
const proyeccion = geoNaturalEarth1().fitExtent(
  [
    [6, 6],
    [W - 6, H - 6],
  ],
  { type: "FeatureCollection", features: PAISES },
);
const camino = geoPath(proyeccion);
const TRAZOS = PAISES.map((f) => ({ iso: f.iso, d: camino(f), caja: camino.bounds(f) }));

// Colores: de un rojo suave a uno intenso según la cantidad (escala logarítmica)
const PALETA = {
  claro: { vacio: [229, 231, 235], desde: [254, 202, 202], hasta: [153, 27, 27], borde: "#ffffff", elegido: "#111827" },
  oscuro: { vacio: [48, 54, 61], desde: [92, 30, 30], hasta: [248, 113, 113], borde: "#0d1117", elegido: "#f9fafb" },
};
const mezcla = (a, b, t) => `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * t)).join(",")})`;

function useOscuro() {
  const [oscuro, setOscuro] = useState(() => document.documentElement.classList.contains("dark"));
  useEffect(() => {
    const obs = new MutationObserver(() => setOscuro(document.documentElement.classList.contains("dark")));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => obs.disconnect();
  }, []);
  return oscuro;
}

const TODO = [0, 0, W, H];

/**
 * Mapa del mundo con los países de las películas (las que vio una persona o el grupo).
 * Tocar un país (o su nombre en la lista) muestra sus películas y acerca el mapa.
 */
export default function MapaMundo({ movies, sujeto, onOpen, progreso }) {
  const oscuro = useOscuro();
  const paleta = oscuro ? PALETA.oscuro : PALETA.claro;
  const conteo = useMemo(() => porPais(movies), [movies]);
  const ranking = useMemo(
    () => Object.entries(conteo).sort((a, b) => b[1].length - a[1].length || nombrePais(a[0]).localeCompare(nombrePais(b[0]))),
    [conteo],
  );
  const max = ranking[0]?.[1].length || 1;
  const sinDato = movies.filter((m) => Array.isArray(m.paises) && m.paises.length === 0).length;
  const [elegido, setElegido] = useState(null);
  const [encima, setEncima] = useState(null);
  const [vista, setVista] = useState(TODO);
  const anim = useRef(0);

  const color = (iso) => {
    const n = conteo[iso]?.length || 0;
    if (!n) return mezcla(paleta.vacio, paleta.vacio, 0);
    const t = max === 1 ? 1 : Math.log(n) / Math.log(max);
    return mezcla(paleta.desde, paleta.hasta, t);
  };

  // Acercar el mapa a un país, con una transición suave
  function irA(destino) {
    cancelAnimationFrame(anim.current);
    const inicio = performance.now();
    const desde = vista;
    const quieto = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const paso = (t) => {
      const k = quieto ? 1 : Math.min(1, (t - inicio) / 450);
      const e = 1 - (1 - k) ** 3;
      setVista(desde.map((v, i) => v + (destino[i] - v) * e));
      if (k < 1) anim.current = requestAnimationFrame(paso);
    };
    anim.current = requestAnimationFrame(paso);
  }
  useEffect(() => () => cancelAnimationFrame(anim.current), []);

  function elegir(iso) {
    if (!iso || iso === elegido) {
      setElegido(null);
      irA(TODO);
      return;
    }
    setElegido(iso);
    const t = TRAZOS.find((x) => x.iso === iso);
    if (!t) return irA(TODO); // países muy chicos que no están dibujados
    const [[x0, y0], [x1, y1]] = t.caja;
    // Una caja con proporción de mapa, con margen y un tamaño mínimo
    let w = Math.max((x1 - x0) * 2.2, 140);
    let h = Math.max((y1 - y0) * 2.2, 140 * (H / W));
    if (w / h > W / H) h = w * (H / W);
    else w = h * (W / H);
    w = Math.min(w, W);
    h = Math.min(h, H);
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    irA([Math.max(0, Math.min(W - w, cx - w / 2)), Math.max(0, Math.min(H - h, cy - h / 2)), w, h]);
  }

  const zoom = W / vista[2];
  const elegidas = elegido ? conteo[elegido] || [] : [];
  const etiqueta = encima || elegido;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <p className="text-sm text-gray-700">
          <span className="text-3xl font-extrabold text-gray-900 mr-1">{ranking.length}</span>
          {ranking.length === 1 ? "país" : "países"} en las películas que {sujeto}
        </p>
        {elegido && (
          <button
            onClick={() => elegir(null)}
            className="min-h-[40px] px-3 rounded-md bg-gray-100 text-gray-800 text-sm font-medium hover:bg-gray-200 inline-flex items-center gap-1"
          >
            <MagnifyingGlassMinusIcon className="w-4 h-4" /> Ver todo el mundo
          </button>
        )}
      </div>

      {progreso && (
        <div className="mt-2 rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-700" role="status">
          Ubicando las películas en el mapa… {progreso.hechas} de {progreso.total}. Es una sola vez y queda guardado para todos.
          <div className="mt-1.5 h-1.5 rounded-full bg-blue-100 overflow-hidden">
            <div className="h-full bg-blue-600 transition-all" style={{ width: `${(progreso.hechas / progreso.total) * 100}%` }} />
          </div>
        </div>
      )}

      <div className="relative mt-3 mx-auto max-w-4xl rounded-xl bg-gray-50 overflow-hidden">
        <svg viewBox={vista.join(" ")} className="w-full h-auto block touch-manipulation" aria-hidden="true">
          {TRAZOS.map((t, i) => (
            <path
              key={i}
              d={t.d}
              fill={color(t.iso)}
              stroke={elegido && t.iso === elegido ? paleta.elegido : paleta.borde}
              strokeWidth={(elegido && t.iso === elegido ? 1.6 : 0.4) / zoom}
              className={conteo[t.iso] ? "cursor-pointer" : ""}
              onClick={() => conteo[t.iso] && elegir(t.iso)}
              onMouseEnter={() => setEncima(t.iso)}
              onMouseLeave={() => setEncima(null)}
            />
          ))}
        </svg>
        {etiqueta && (
          <div className="pointer-events-none absolute left-2 top-2 rounded-lg bg-white/95 dark:bg-[#161b22]/95 shadow px-2.5 py-1.5 text-sm">
            <span className="mr-1">{bandera(etiqueta)}</span>
            <strong>{nombrePais(etiqueta)}</strong>
            <span className="text-gray-600">
              {" "}
              · {conteo[etiqueta]?.length || 0} {conteo[etiqueta]?.length === 1 ? "película" : "películas"}
            </span>
          </div>
        )}
        {/* Referencia de colores */}
        <div className="pointer-events-none absolute right-2 bottom-2 flex items-center gap-1.5 rounded-md bg-white/90 dark:bg-[#161b22]/90 px-2 py-1 text-[11px] text-gray-700">
          <span>1</span>
          <span className="w-16 h-2 rounded-full" style={{ background: `linear-gradient(90deg, ${mezcla(paleta.desde, paleta.desde, 0)}, ${mezcla(paleta.hasta, paleta.hasta, 0)})` }} />
          <span>{max}</span>
        </div>
      </div>

      <p className="sr-only">
        {ranking.map(([iso, l]) => `${nombrePais(iso)}: ${l.length}`).join(", ")}
      </p>

      {/* Países (también sirven para elegir los muy chicos) */}
      {ranking.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {ranking.map(([iso, l]) => (
            <li key={iso}>
              <button
                onClick={() => elegir(iso)}
                aria-pressed={iso === elegido}
                className={`min-h-[36px] inline-flex items-center gap-1.5 rounded-full border px-2.5 text-sm ${
                  iso === elegido ? "border-red-700 bg-red-50 text-red-700 font-semibold" : "border-gray-200 bg-white text-gray-800 hover:bg-gray-50"
                }`}
              >
                <span aria-hidden="true">{bandera(iso)}</span>
                {nombrePais(iso)}
                <span className="text-xs text-gray-600">{l.length}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {elegido && (
        <div className="mt-4" aria-live="polite">
          <h4 className="font-semibold">
            {bandera(elegido)} {nombrePais(elegido)}: {elegidas.length} {elegidas.length === 1 ? "película" : "películas"}
          </h4>
          <div className="-mx-4 px-4 mt-2 overflow-x-auto no-scrollbar">
            <div className="flex gap-3">
              {elegidas.map((m) => (
                <MiniPoster key={m.id} movie={m} onOpen={onOpen} className="w-24" />
              ))}
            </div>
          </div>
        </div>
      )}

      {!progreso && sinDato > 0 && (
        <p className="mt-3 text-xs text-gray-600">
          {sinDato === 1 ? "1 película no tiene país" : `${sinDato} películas no tienen país`} en TMDB y no aparecen en el mapa.
        </p>
      )}
    </div>
  );
}
