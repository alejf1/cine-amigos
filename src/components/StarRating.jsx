import { StarIcon } from "@heroicons/react/24/solid";

/**
 * Estrellas para puntuar. `size` = "sm" (tarjeta) o "lg" (ficha).
 * Las áreas táctiles son de al menos 28 px (sm) y 44 px (lg).
 */
export default function StarRating({ value = 0, onChange, disabled = false, size = "sm", disabledHint }) {
  const boton = size === "lg" ? "w-11 h-11" : "w-7 h-7";
  const icono = size === "lg" ? "w-8 h-8" : "w-5 h-5";
  return (
    <div className="flex items-center justify-center" role="radiogroup" aria-label="Tu puntuación">
      {[1, 2, 3, 4, 5].map((n) => {
        const lleno = value >= n;
        return (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            onClick={() => onChange?.(n)}
            disabled={disabled}
            title={disabled ? disabledHint : `${n} estrella${n !== 1 ? "s" : ""}`}
            className={`${boton} flex items-center justify-center rounded-full transition ${
              disabled ? "cursor-not-allowed" : "hover:bg-yellow-50 active:scale-90"
            }`}
          >
            <StarIcon
              strokeWidth={1.25}
              className={`${icono} transition ${
                disabled ? "estrella-inactiva" : lleno ? "estrella-llena" : "estrella-vacia"
              }`}
            />
          </button>
        );
      })}
    </div>
  );
}
