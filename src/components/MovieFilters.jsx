import { MagnifyingGlassIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { StarIcon, BookmarkIcon, Square2StackIcon } from "@heroicons/react/24/solid";
import { PLATAFORMAS } from "../lib/plataformas";

const ORDENES = [
  { id: "sugerido", label: "Orden: sugerido" },
  { id: "recientes", label: "Más recientes" },
  { id: "promedio", label: "Mejor promedio" },
  { id: "cortas", label: "Más cortas" },
  { id: "titulo", label: "Título A-Z" },
];

const CHIP_BASE =
  "shrink-0 px-4 min-h-[40px] rounded-full text-sm font-medium transition flex items-center gap-1.5 whitespace-nowrap";

export default function MovieFilters({
  filter,
  selectFilter,
  searchTerm,
  setSearchTerm,
  genero,
  setGenero,
  generos,
  orden,
  setOrden,
  cantidad,
  cantidadQuieroVer,
  cantidadSagas,
  plataforma,
  setPlataforma,
  misPlataformas = [],
  onConfigPlataformas,
  progresoPlataformas,
}) {
  const esSagas = filter === "sagas";
  const chips = [
    { id: "all", label: "Todas", on: "bg-gray-800 text-white", off: "bg-white text-gray-700 border border-gray-200" },
    { id: "seen", label: "Vistas", on: "bg-green-700 text-white", off: "bg-green-50 text-green-700 border border-green-100" },
    { id: "unseen", label: "No vistas", on: "bg-red-600 text-white", off: "bg-red-50 text-red-700 border border-red-100" },
    {
      id: "watchlist",
      label: `Quiero verla${cantidadQuieroVer ? ` (${cantidadQuieroVer})` : ""}`,
      Icon: BookmarkIcon,
      on: "bg-blue-600 text-white",
      off: "bg-blue-50 text-blue-700 border border-blue-100",
    },
    {
      id: "ranking",
      label: "Mejor valoradas",
      Icon: StarIcon,
      on: "bg-amber-700 text-white",
      off: "bg-amber-50 text-amber-700 border border-amber-100",
    },
    {
      id: "sagas",
      label: `Sagas${cantidadSagas ? ` (${cantidadSagas})` : ""}`,
      Icon: Square2StackIcon,
      on: "bg-purple-700 text-white",
      off: "bg-purple-50 text-purple-800 border border-purple-100",
    },
  ];

  return (
    <div className="space-y-3">
      <div className="relative">
        <MagnifyingGlassIcon className="w-5 h-5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          inputMode="search"
          placeholder="Buscar por título, director, género o año…"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-10 pr-10 min-h-[44px] rounded-lg text-base sm:text-sm border border-gray-300 bg-white focus:border-blue-500 focus:outline-none"
          aria-label="Buscar películas"
        />
        {searchTerm && (
          <button
            onClick={() => setSearchTerm("")}
            className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-gray-400"
            aria-label="Borrar búsqueda"
          >
            <XMarkIcon className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* En el celular se deslizan de costado; en pantallas grandes se acomodan */}
      <div className="-mx-4 px-4 md:mx-0 md:px-0 overflow-x-auto no-scrollbar">
        <div className="flex gap-2 md:flex-wrap" role="tablist" aria-label="Filtros">
          {chips.map(({ id, label, Icon, on, off }) => (
            <button
              key={id}
              role="tab"
              aria-selected={filter === id}
              onClick={() => selectFilter(id)}
              className={`${CHIP_BASE} ${filter === id ? on : off}`}
              title={id === "ranking" ? "Películas con 2 o más votos, ordenadas por promedio" : undefined}
            >
              {Icon && <Icon className="w-4 h-4" />}
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 md:flex md:items-center">
        <label className="sr-only" htmlFor="filtro-genero">Género</label>
        <select
          id="filtro-genero"
          value={genero}
          onChange={(e) => setGenero(e.target.value)}
          disabled={esSagas}
          className="min-h-[44px] rounded-lg border border-gray-300 bg-white px-3 text-base sm:text-sm md:w-48 disabled:opacity-60"
        >
          <option value="">Género: todos</option>
          {generos.map((g) => (
            <option key={g} value={g}>{g}</option>
          ))}
        </select>

        <label className="sr-only" htmlFor="filtro-orden">Ordenar</label>
        <select
          id="filtro-orden"
          value={filter === "ranking" ? "promedio" : orden}
          onChange={(e) => setOrden(e.target.value)}
          disabled={filter === "ranking" || esSagas}
          className="min-h-[44px] rounded-lg border border-gray-300 bg-white px-3 text-base sm:text-sm md:w-64 disabled:opacity-60"
        >
          {ORDENES.map((o) => (
            <option key={o.id} value={o.id}>{o.label}</option>
          ))}
        </select>

        <label className="sr-only" htmlFor="filtro-plataforma">Dónde verla</label>
        <select
          id="filtro-plataforma"
          value={plataforma}
          onChange={(e) => (e.target.value === "__config" ? onConfigPlataformas() : setPlataforma(e.target.value))}
          disabled={esSagas}
          className="col-span-2 min-h-[44px] rounded-lg border border-gray-300 bg-white px-3 text-base sm:text-sm md:w-56 disabled:opacity-60"
        >
          <option value="">Dónde: en cualquier lado</option>
          {misPlataformas.length > 0 && <option value="mias">En mis plataformas</option>}
          <option value="gratis">Gratis</option>
          <optgroup label="Plataforma">
            {PLATAFORMAS.filter((p) => !["youtube", "googleplay"].includes(p.id)).map((p) => (
              <option key={p.id} value={p.id}>{p.nombre}</option>
            ))}
          </optgroup>
          <option value="__config">{misPlataformas.length ? "Cambiar mis plataformas…" : "Elegir mis plataformas…"}</option>
        </select>

        <span className="col-span-2 text-xs text-gray-500 md:ml-auto">
          {esSagas ? `${cantidad} saga${cantidad !== 1 ? "s" : ""}` : `${cantidad} película${cantidad !== 1 ? "s" : ""}`}
        </span>
      </div>

      {progresoPlataformas && plataforma && !esSagas && (
        <div className="rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-700" role="status">
          Revisando en qué plataformas está cada película… {progresoPlataformas.hechas} de {progresoPlataformas.total}
          <div className="mt-1.5 h-1.5 rounded-full bg-blue-100 overflow-hidden">
            <div
              className="h-full bg-blue-600 transition-all"
              style={{ width: `${(progresoPlataformas.hechas / progresoPlataformas.total) * 100}%` }}
            />
          </div>
          <p className="text-xs mt-1">Es una sola vez: queda guardado para todo el grupo.</p>
        </div>
      )}
    </div>
  );
}
