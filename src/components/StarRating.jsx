import { useEffect, useRef, useState } from "react";
import { StarIcon } from "@heroicons/react/24/solid";

const REACCION = {
  1: { texto: "Uff…", clase: "text-red-700" },
  2: { texto: "Meh", clase: "text-gray-700" },
  3: { texto: "Está bien", clase: "text-gray-800" },
  4: { texto: "¡Muy buena!", clase: "text-green-700" },
  5: { texto: "¡Obra maestra!", clase: "text-amber-700" },
};
const COLORES = ["#f59e0b", "#ef4444", "#3b82f6", "#10b981", "#8b5cf6", "#ec4899"];

const sinAnimaciones = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const vibrar = (patron) => {
  try {
    navigator.vibrate?.(patron);
  } catch {
    /* no disponible */
  }
};

/** Explosión chica de confeti desde las estrellas */
function Confeti({ grande }) {
  const piezas = useRef(
    Array.from({ length: grande ? 28 : 16 }, (_, i) => {
      const ang = (Math.PI * 2 * i) / (grande ? 28 : 16) + Math.random() * 0.4;
      const dist = (grande ? 70 : 45) + Math.random() * (grande ? 60 : 35);
      return {
        dx: Math.cos(ang) * dist,
        dy: Math.sin(ang) * dist - (grande ? 30 : 15),
        color: COLORES[i % COLORES.length],
        giro: Math.random() * 540,
        dur: 650 + Math.random() * 350,
      };
    }),
  ).current;
  return (
    <span className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden="true">
      {piezas.map((p, i) => (
        <span
          key={i}
          className="absolute w-2 h-1 rounded-sm estrella-confeti"
          style={{
            background: p.color,
            "--dx": `${p.dx}px`,
            "--dy": `${p.dy}px`,
            "--giro": `${p.giro}deg`,
            animationDuration: `${p.dur}ms`,
          }}
        />
      ))}
    </span>
  );
}

/**
 * Estrellas para puntuar. `size` = "sm" (tarjeta) o "lg" (ficha).
 * Se puede tocar una estrella o deslizar el dedo sobre ellas.
 * Al elegir hay una reacción: "pop", vibración y, en "lg", un mensaje
 * (con 5 estrellas sale confeti; con 1, las estrellas tiemblan).
 */
export default function StarRating({ value = 0, onChange, disabled = false, size = "sm", disabledHint }) {
  const grande = size === "lg";
  const boton = grande ? "w-11 h-11" : "w-7 h-7";
  const icono = grande ? "w-8 h-8" : "w-5 h-5";

  const [previa, setPrevia] = useState(0); // mientras se desliza o se pasa el mouse
  const [pop, setPop] = useState(0);
  const [reaccion, setReaccion] = useState(null); // { n, id }
  const arrastrando = useRef(false);
  const tocada = useRef(null); // lo que eligió la persona (para reaccionar cuando se guarde)
  const fila = useRef(null);

  // La reacción sale cuando el valor cambia por lo que eligió la persona
  // (si había que confirmar y se canceló, no reacciona)
  useEffect(() => {
    if (tocada.current == null || value !== tocada.current) return;
    const n = value;
    tocada.current = null;
    if (!n) return;
    vibrar(n === 5 ? [20, 40, 20, 40, 30] : n === 1 ? [60] : 15);
    setReaccion({ n, id: Date.now() });
    const t = setTimeout(() => setReaccion(null), 1800);
    return () => clearTimeout(t);
  }, [value]);

  const quieto = sinAnimaciones();
  const mostrar = previa || value;

  function estrellaEn(x) {
    const r = fila.current.getBoundingClientRect();
    return Math.min(5, Math.max(1, Math.ceil(((x - r.left) / r.width) * 5)));
  }
  function marcarPrevia(n) {
    if (n === previa) return;
    setPrevia(n);
    setPop(n);
    if (arrastrando.current) vibrar(8);
  }
  function elegir(n) {
    tocada.current = n;
    onChange?.(n);
  }

  const r = reaccion && REACCION[reaccion.n];

  return (
    <div className="relative flex flex-col items-center">
      <div
        ref={fila}
        className={`flex items-center justify-center select-none ${reaccion?.n === 1 && !quieto ? "estrella-tiembla" : ""}`}
        style={{ touchAction: disabled ? "auto" : "pan-y" }}
        role="radiogroup"
        aria-label="Tu puntuación"
        onPointerDown={(e) => {
          if (disabled || e.button > 0) return;
          arrastrando.current = true;
          e.currentTarget.setPointerCapture?.(e.pointerId);
          marcarPrevia(estrellaEn(e.clientX));
        }}
        onPointerMove={(e) => {
          if (disabled) return;
          // Con mouse, pasar por encima ya muestra la previa; con el dedo, sólo al deslizar
          if (arrastrando.current || e.pointerType === "mouse") marcarPrevia(estrellaEn(e.clientX));
        }}
        onPointerUp={(e) => {
          if (disabled || !arrastrando.current) return;
          arrastrando.current = false;
          const n = estrellaEn(e.clientX);
          setPrevia(0);
          elegir(n);
        }}
        onPointerCancel={() => {
          arrastrando.current = false;
          setPrevia(0);
        }}
        onPointerLeave={(e) => e.pointerType === "mouse" && !arrastrando.current && setPrevia(0)}
      >
        {[1, 2, 3, 4, 5].map((n) => {
          const lleno = mostrar >= n;
          return (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={value === n}
              // El toque y el deslizamiento se manejan arriba; esto queda para el teclado
              onClick={(e) => {
                if (e.detail === 0) elegir(n);
              }}
              disabled={disabled}
              title={disabled ? disabledHint : `${n} estrella${n !== 1 ? "s" : ""}`}
              className={`${boton} flex items-center justify-center rounded-full transition ${
                disabled ? "cursor-not-allowed" : "hover:bg-yellow-50"
              }`}
            >
              <StarIcon
                key={pop === n && !quieto ? `pop-${n}-${mostrar}` : n}
                strokeWidth={1.25}
                className={`${icono} transition ${
                  disabled ? "estrella-inactiva" : lleno ? "estrella-llena" : "estrella-vacia"
                } ${pop === n && !quieto ? "estrella-pop" : ""}`}
              />
            </button>
          );
        })}
      </div>

      {reaccion && reaccion.n === 5 && !quieto && <Confeti key={reaccion.id} grande={grande} />}

      {grande && (
        <p className="h-6 mt-1 text-sm font-semibold" aria-live="polite">
          {r && (
            <span key={reaccion.id} className={`${r.clase} ${quieto ? "" : "estrella-mensaje"} inline-block`}>
              {r.texto}
            </span>
          )}
        </p>
      )}
    </div>
  );
}
