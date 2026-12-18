import { useCallback, useEffect, useRef, useState } from "react";

// Navegación por hash:
//   #/peliculas, #/quevemos, #/grupo, #/anio          → secciones
//   #/grupo/u/<usuarioId>                              → perfil de alguien
//   #/peliculas/p/<peliculaId>                         → ficha de una película
//   #/grupo/u/<usuarioId>/p/<peliculaId>               → ficha abierta sobre un perfil
// Así el botón "atrás" del celular cierra la ficha, el perfil o vuelve de sección,
// y se puede compartir el link de una película.

export const SECCIONES = ["peliculas", "quevemos", "grupo", "anio"];

function leer() {
  const partes = window.location.hash.replace(/^#\/?/, "").split("/");
  const seccion = SECCIONES.includes(partes[0]) ? partes[0] : "peliculas";
  const pares = {};
  for (let i = 1; i + 1 < partes.length; i += 2) pares[partes[i]] = decodeURIComponent(partes[i + 1]);
  return { seccion, perfilId: pares.u || null, fichaId: pares.p || null };
}

function armar({ seccion, perfilId, fichaId }) {
  let h = `#/${seccion}`;
  if (perfilId) h += `/u/${encodeURIComponent(perfilId)}`;
  if (fichaId) h += `/p/${encodeURIComponent(fichaId)}`;
  return h;
}

export function useHashRoute() {
  const [ruta, setRuta] = useState(leer);
  const fichaAbiertaAca = useRef(false);
  const perfilAbiertoAca = useRef(false);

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

  // reemplazar: al pasar de una ficha a otra (por ejemplo, "Del mismo director")
  // no se suma un paso al historial, así "atrás" o la X cierran la ficha directamente
  const abrirFicha = useCallback((movieId, { reemplazar = false } = {}) => {
    const destino = armar({ ...leer(), fichaId: movieId });
    if (reemplazar) {
      window.location.replace(destino);
    } else {
      fichaAbiertaAca.current = true;
      window.location.hash = destino;
    }
  }, []);

  const cerrarFicha = useCallback(() => {
    if (fichaAbiertaAca.current) {
      // Se abrió desde la app: volver atrás deja el historial limpio
      fichaAbiertaAca.current = false;
      window.history.back();
    } else {
      // Se entró con un link directo a la ficha
      window.history.replaceState(null, "", armar({ ...leer(), fichaId: null }));
      setRuta(leer());
    }
  }, []);

  // Abrir un perfil. Si había una ficha abierta, la reemplaza (así "atrás"
  // desde el perfil vuelve a donde estabas antes de la ficha).
  const abrirPerfil = useCallback((usuarioId) => {
    const actual = leer();
    const seccion = actual.seccion === "peliculas" || actual.seccion === "grupo" ? actual.seccion : "grupo";
    const destino = armar({ seccion, perfilId: usuarioId, fichaId: null });
    if (actual.fichaId && fichaAbiertaAca.current) window.location.replace(destino);
    else window.location.hash = destino;
    fichaAbiertaAca.current = false;
    perfilAbiertoAca.current = true;
    window.scrollTo({ top: 0 });
  }, []);

  const cerrarPerfil = useCallback(() => {
    if (perfilAbiertoAca.current) {
      perfilAbiertoAca.current = false;
      window.history.back();
    } else {
      window.history.replaceState(null, "", armar({ seccion: leer().seccion }));
      setRuta(leer());
    }
  }, []);

  return { ...ruta, irA, abrirFicha, cerrarFicha, abrirPerfil, cerrarPerfil };
}
