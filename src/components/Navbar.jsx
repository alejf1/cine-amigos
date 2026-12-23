import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { PlusIcon, BellIcon, PowerIcon, SunIcon, MoonIcon, ComputerDesktopIcon, CheckIcon, UserCircleIcon, ArrowDownTrayIcon, ShieldCheckIcon } from "@heroicons/react/24/outline";
import { useTheme } from "../hooks/useTheme";
import { SectionTabs } from "./SectionNav";

function cerrarSesion() {
  localStorage.removeItem("authUser");
  window.location.reload();
}

export default function Navbar({ currentUser, onOpenAdd, sinLeer = 0, onOpenNotifs, seccion, irA, onOpenProfile, onImportar, onAdministrar }) {
  const inicial = currentUser?.nombre?.charAt(0)?.toUpperCase() || "?";
  const { preferencia, elegir } = useTheme();
  const temas = [
    { id: "claro", label: "Claro", Icon: SunIcon },
    { id: "oscuro", label: "Oscuro", Icon: MoonIcon },
    { id: "auto", label: "Automático", Icon: ComputerDesktopIcon },
  ];

  return (
    <header className="bg-white shadow sticky top-0 z-30 pt-[env(safe-area-inset-top)]">
      <div className="max-w-6xl mx-auto px-3 sm:px-4 py-2 sm:py-3 flex items-center justify-between gap-2">
        <button
          onClick={() => irA("peliculas")}
          className="flex items-center gap-3 min-w-0 text-left"
          aria-label="Ir a Películas"
        >
          <span className="text-lg sm:text-2xl font-bold truncate">🎬 Los pibes cinéfilos</span>
          <span className="text-sm text-gray-500 hidden lg:block">Son todos putos menos el Ale - By Emi.</span>
        </button>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            onClick={onOpenAdd}
            className="bg-red-600 text-white rounded-full sm:rounded-md w-10 h-10 sm:w-auto sm:h-auto sm:px-3 sm:py-2 flex items-center justify-center gap-2 hover:bg-red-700 transition"
            aria-label="Añadir película"
          >
            <PlusIcon className="w-5 h-5 sm:w-4 sm:h-4" />
            <span className="hidden sm:inline">Añadir</span>
          </button>

          <button
            onClick={onOpenNotifs}
            className="relative w-10 h-10 rounded-full bg-gray-100 hover:bg-gray-200 transition flex items-center justify-center"
            aria-label={sinLeer ? `Notificaciones: ${sinLeer} sin leer` : "Notificaciones"}
          >
            <BellIcon className="w-6 h-6 text-gray-600" />
            {sinLeer > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[1.25rem] h-5 px-1 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center ring-2 ring-white dark:ring-[#21262d]">
                {sinLeer > 9 ? "9+" : sinLeer}
              </span>
            )}
          </button>

          <Menu as="div" className="relative">
            <MenuButton
              className="flex items-center gap-2 rounded-full sm:rounded-md bg-gray-100 hover:bg-gray-200 transition p-0.5 sm:pl-1 sm:pr-3 sm:py-1"
              aria-label="Menú de usuario"
            >
              <span className="w-9 h-9 rounded-full bg-blue-600 text-white font-semibold flex items-center justify-center">
                {inicial}
              </span>
              <span className="hidden sm:inline text-sm">{currentUser?.nombre || "Usuario"}</span>
            </MenuButton>
            <MenuItems
              anchor="bottom end"
              className="z-50 mt-2 w-56 rounded-md bg-white shadow-lg border py-1 focus:outline-none"
            >
              <div className="px-4 py-2 text-sm text-gray-500 border-b">
                Entraste como <span className="font-semibold text-gray-800">{currentUser?.nombre}</span>
              </div>
              <MenuItem>
                <button
                  onClick={() => onOpenProfile?.(currentUser.id)}
                  className="w-full flex items-center gap-2 px-4 py-3 text-sm text-gray-700 data-[focus]:bg-gray-100 border-b"
                >
                  <UserCircleIcon className="w-5 h-5" /> Mi perfil y diario
                </button>
              </MenuItem>
              {onAdministrar && (
                <MenuItem>
                  <button
                    onClick={onAdministrar}
                    className="w-full flex items-center gap-2 px-4 py-3 text-sm text-gray-700 data-[focus]:bg-gray-100 border-b"
                  >
                    <ShieldCheckIcon className="w-5 h-5" /> Administrar perfiles
                  </button>
                </MenuItem>
              )}
              {onImportar && (
                <MenuItem>
                  <button
                    onClick={onImportar}
                    className="w-full flex items-center gap-2 px-4 py-3 text-sm text-gray-700 data-[focus]:bg-gray-100 border-b"
                  >
                    <ArrowDownTrayIcon className="w-5 h-5" /> Importar desde Letterboxd
                  </button>
                </MenuItem>
              )}
              <div className="px-4 pt-2 pb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">Tema</div>
              {temas.map((t) => (
                <MenuItem key={t.id}>
                  <button
                    onClick={() => elegir(t.id)}
                    className="w-full flex items-center gap-2 px-4 py-3 text-sm text-gray-700 data-[focus]:bg-gray-100"
                  >
                    <t.Icon className="w-5 h-5" /> {t.label}
                    {preferencia === t.id && (
                      <>
                        <CheckIcon className="w-4 h-4 ml-auto text-blue-600" aria-hidden="true" />
                        <span className="sr-only">(elegido)</span>
                      </>
                    )}
                  </button>
                </MenuItem>
              ))}
              <div className="border-t my-1" />
              <MenuItem>
                <button
                  onClick={cerrarSesion}
                  className="w-full flex items-center gap-2 px-4 py-3 text-sm text-gray-700 data-[focus]:bg-gray-100"
                >
                  <PowerIcon className="w-5 h-5" /> Cerrar sesión
                </button>
              </MenuItem>
            </MenuItems>
          </Menu>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4">
        <SectionTabs seccion={seccion} irA={irA} />
      </div>
    </header>
  );
}
