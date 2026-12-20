import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "../supabaseClient";
import { dondeVer } from "../lib/plataformas";

const VENCE = 7 * 24 * 60 * 60 * 1000; // se vuelve a revisar cada 7 días
const EN_PARALELO = 4;

const fila = (peliculaId, d) => ({
  pelicula_id: peliculaId,
  incluida: d.tmdbId ? d.suscripcion.map((p) => p.id) : [],
  gratis: d.tmdbId ? d.gratis.map((p) => p.id) : [],
  alquiler: d.tmdbId ? d.alquiler.map((p) => p.id) : [],
  identificada: !!d.tmdbId,
  actualizado: new Date().toISOString(),
});

/**
 * Disponibilidad en plataformas de todas las películas, compartida por el grupo
 * en Supabase. Cuando `activo` es true, revisa en TMDB las que faltan o están
 * vencidas (de a 4 por vez) y guarda el resultado para todos.
 */
export default function useDisponibilidad(movies, activo, onTmdbId) {
  const [mapa, setMapa] = useState({});
  const [cargada, setCargada] = useState(false);
  const [progreso, setProgreso] = useState(null); // { hechas, total } mientras revisa
  const corriendo = useRef(false);
  const tmdbRef = useRef(onTmdbId);
  tmdbRef.current = onTmdbId;

  useEffect(() => {
    let vigente = true;
    supabase
      .from("plataformas_peliculas")
      .select("pelicula_id, incluida, gratis, alquiler, identificada, actualizado")
      .then(({ data, error }) => {
        if (!vigente) return;
        if (error) console.error("No se pudo leer la disponibilidad:", error);
        setMapa(Object.fromEntries((data || []).map((x) => [x.pelicula_id, x])));
        setCargada(true);
      });
    return () => {
      vigente = false;
    };
  }, []);

  /** Guarda lo que se averiguó al abrir una ficha (así sirve para los filtros). */
  const mapaRef = useRef(mapa);
  mapaRef.current = mapa;
  const registrar = useCallback(async (peliculaId, datos) => {
    // Si ya se revisó hace poco, no pisar (los datos de la ficha pueden venir de una copia guardada más vieja)
    const previa = mapaRef.current[peliculaId];
    if (previa && Date.now() - new Date(previa.actualizado).getTime() < 12 * 60 * 60 * 1000) return;
    const f = fila(peliculaId, datos);
    setMapa((m) => ({ ...m, [peliculaId]: f }));
    const { error } = await supabase.from("plataformas_peliculas").upsert(f);
    if (error) console.error("No se pudo guardar la disponibilidad:", error);
  }, []);

  useEffect(() => {
    if (!activo || !cargada || corriendo.current || !movies.length) return;
    const ahora = Date.now();
    const pendientes = movies.filter((m) => {
      const x = mapa[m.id];
      return !x || ahora - new Date(x.actualizado).getTime() > VENCE;
    });
    if (!pendientes.length) return;

    corriendo.current = true;
    let hechas = 0;
    let lote = [];
    setProgreso({ hechas: 0, total: pendientes.length });
    const guardarLote = async () => {
      if (!lote.length) return;
      const enviar = lote;
      lote = [];
      const { error } = await supabase.from("plataformas_peliculas").upsert(enviar);
      if (error) console.error("No se pudo guardar la disponibilidad:", error);
    };
    const cola = [...pendientes];
    const trabajador = async () => {
      while (cola.length) {
        const m = cola.shift();
        try {
          const d = await dondeVer(m, (id) => tmdbRef.current?.(m.id, id));
          const f = fila(m.id, d);
          lote.push(f);
          setMapa((prev) => ({ ...prev, [m.id]: f }));
          if (lote.length >= 20) await guardarLote();
        } catch {
          /* sin conexión o TMDB no respondió: queda para la próxima */
        }
        hechas++;
        setProgreso({ hechas, total: pendientes.length });
      }
    };
    Promise.all(Array.from({ length: EN_PARALELO }, trabajador))
      .then(guardarLote)
      .finally(() => {
        corriendo.current = false;
        setProgreso(null);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- se dispara al activarse; el mapa se actualiza adentro
  }, [activo, cargada, movies.length]);

  return { mapa, progreso, registrar, cargada };
}
