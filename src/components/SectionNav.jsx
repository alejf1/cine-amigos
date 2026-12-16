import { FilmIcon, SparklesIcon, UserGroupIcon, GiftIcon } from "@heroicons/react/24/outline";
import {
  FilmIcon as FilmSolid,
  SparklesIcon as SparklesSolid,
  UserGroupIcon as UserGroupSolid,
  GiftIcon as GiftSolid,
} from "@heroicons/react/24/solid";

const ITEMS = [
  { id: "peliculas", label: "Películas", Icon: FilmIcon, IconActivo: FilmSolid },
  { id: "quevemos", label: "¿Qué vemos?", Icon: SparklesIcon, IconActivo: SparklesSolid },
  { id: "grupo", label: "Grupo", Icon: UserGroupIcon, IconActivo: UserGroupSolid },
  { id: "anio", label: "Mi año", Icon: GiftIcon, IconActivo: GiftSolid },
];

/** Pestañas para pantallas medianas y grandes (van dentro de la barra superior). */
export function SectionTabs({ seccion, irA }) {
  return (
    <nav className="hidden md:flex gap-1 -mb-px" aria-label="Secciones">
      {ITEMS.map(({ id, label, Icon, IconActivo }) => {
        const activo = seccion === id;
        const I = activo ? IconActivo : Icon;
        return (
          <button
            key={id}
            onClick={() => irA(id)}
            aria-current={activo ? "page" : undefined}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition ${
              activo
                ? "border-blue-600 text-blue-700"
                : "border-transparent text-gray-500 hover:text-gray-800 hover:border-gray-300"
            }`}
          >
            <I className="w-5 h-5" /> {label}
          </button>
        );
      })}
    </nav>
  );
}

/** Barra inferior fija para celulares, al alcance del pulgar. */
export function BottomNav({ seccion, irA }) {
  return (
    <nav
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-gray-200 pb-[env(safe-area-inset-bottom)]"
      aria-label="Secciones"
    >
      <div className="grid grid-cols-4">
        {ITEMS.map(({ id, label, Icon, IconActivo }) => {
          const activo = seccion === id;
          const I = activo ? IconActivo : Icon;
          return (
            <button
              key={id}
              onClick={() => irA(id)}
              aria-current={activo ? "page" : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[56px] text-[11px] font-medium ${
                activo ? "text-blue-700" : "text-gray-500"
              }`}
            >
              <I className="w-6 h-6" />
              {label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
