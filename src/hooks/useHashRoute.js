import { useCallback, useEffect, useRef, useState } from "react";

// Navegación por hash: #/peliculas, #/quevemos, #/grupo, #/anio
// y la ficha de una película: #/peliculas/p/<id>
// Así el botón "atrás" del celular cierra la ficha o vuelve de sección,
// y se puede compartir el link de una película.

export const SECCIONES = ["peliculas", "quevemos", "grupo", "anio"];

function leer() {
  const partes = window.location.hash.replace(/^#\/?/, "").split("/");
  const seccion = SECCIONES.includes(partes[0]) ? partes[0] : "peliculas";
  const fichaId = partes[1] === "p" && partes[2] ? decodeURIComponent(partes[2]) : null;
  return { seccion, fichaId };
}

export function useHashRoute() {
  const [ruta, setRuta] = useState(leer);
  const fichaAbiertaAca = useRef(false);

  useEffect(() => {
    const onHash = () => setRuta(leer());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const irA = useCallback((seccion) => {
    fichaAbiertaAca.current = false;
    window.location.hash = `#/${seccion}`;
    window.scrollTo({ top: 0 });
  }, []);

  const abrirFicha = useCallback((movieId) => {
    fichaAbiertaAca.current = true;
    window.location.hash = `#/${leer().seccion}/p/${encodeURIComponent(movieId)}`;
  }, []);

  const cerrarFicha = useCallback(() => {
    if (fichaAbiertaAca.current) {
      // Se abrió desde la app: volver atrás deja el historial limpio
      fichaAbiertaAca.current = false;
      window.history.back();
    } else {
      // Se entró con un link directo a la ficha
      window.history.replaceState(null, "", `#/${leer().seccion}`);
      setRuta(leer());
    }
  }, []);

  return { ...ruta, irA, abrirFicha, cerrarFicha };
}
