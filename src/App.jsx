import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "./supabaseClient";
import Navbar from "./components/Navbar";
import { BottomNav } from "./components/SectionNav";
import MovieGrid from "./components/MovieGrid";
import MovieFilters from "./components/MovieFilters";
import MovieDetail from "./components/MovieDetail";
import AddMovieSheet from "./components/AddMovieSheet";
import EditMovieModal from "./components/EditMovieModal";
import UserStats from "./components/UserStats";
import RatingReminderModal from "./components/RatingReminderModal";
import WhatToWatch from "./components/WhatToWatch";
import GroupView from "./components/GroupView";
import YearInReview from "./components/YearInReview";
import ForYou from "./components/ForYou";
import Profile from "./components/Profile";
import { useStableOrder } from "./hooks/useStableOrder";
import { useHashRoute } from "./hooks/useHashRoute";
import { generosDe, generosDisponibles, generoTexto } from "./lib/generos";
import { puntajePelicula } from "./lib/busqueda";
import { claveSaga } from "./lib/stats";
import { cumplePlataforma } from "./lib/plataformas";
import { resumenSagas, ordenarSagas, buscarSagas } from "./lib/sagas";
import useDisponibilidad from "./hooks/useDisponibilidad";
import MisPlataformas from "./components/MisPlataformas";
import NotificationsPanel from "./components/NotificationsPanel";
import ImportarLetterboxd from "./components/ImportarLetterboxd";
import AdminUsuarios from "./components/AdminUsuarios";
import SagasView from "./components/SagasView";
import SagaSheet from "./components/SagaSheet";
import { completarPaises } from "./lib/paises";

const MIN_VOTOS_RANKING = 2;

// Lo que se trae de cada película. La relación con usuarios se indica
// explícitamente para que no haya ambigüedad con las tablas intermedias.
const SELECT_PELICULA =
  "*, vistas(*), ratings(*, usuarios!ratings_usuario_id_fkey(nombre)), quiero_ver(usuario_id), comentarios(count)";

function normalizar(p) {
  return {
    ...p,
    vistas: p.vistas || [],
    ratings: p.ratings || [],
    quiero_ver: (p.quiero_ver || []).map((q) => q.usuario_id),
    comentariosCount: p.comentarios?.[0]?.count || 0,
  };
}

const contarVistas = (m) => (m.vistas || []).filter((v) => v.estado === "vista").length;

const promedio = (m) => {
  const ratings = m.ratings || [];
  if (ratings.length === 0) return 0;
  return ratings.reduce((sum, r) => sum + r.rating, 0) / ratings.length;
};

// Orden por defecto: primero las que nadie vio, luego las menos vistas
function compararPorVistas(a, b) {
  const aCount = contarVistas(a);
  const bCount = contarVistas(b);
  if (aCount === 0 && bCount !== 0) return -1;
  if (bCount === 0 && aCount !== 0) return 1;
  return aCount - bCount;
}

// Ranking: mayor promedio primero; si empatan, la que tiene más votos; luego por título
function compararRanking(a, b) {
  const diff = promedio(b) - promedio(a);
  if (Math.abs(diff) > 1e-9) return diff;
  const votos = (b.ratings?.length || 0) - (a.ratings?.length || 0);
  if (votos !== 0) return votos;
  return a.titulo.localeCompare(b.titulo);
}

const COMPARADORES = {
  sugerido: compararPorVistas,
  recientes: (a, b) =>
    (b.created_at ? Date.parse(b.created_at) : 0) - (a.created_at ? Date.parse(a.created_at) : 0),
  // Las que tienen votos primero, de mayor a menor promedio
  promedio: (a, b) => (b.ratings.length > 0) - (a.ratings.length > 0) || compararRanking(a, b),
  // Las que no tienen duración cargada van al final
  cortas: (a, b) => (a.duracion || 9999) - (b.duracion || 9999),
  titulo: (a, b) => a.titulo.localeCompare(b.titulo, "es"),
};

export default function App({ preselectedUser }) {
  const [users, setUsers] = useState([]);
  const [currentUser, setCurrentUser] = useState(preselectedUser || null);
  const [movies, setMovies] = useState([]);
  const [sagas, setSagas] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [sinLeer, setSinLeer] = useState(0);
  const [notifAbierto, setNotifAbierto] = useState(false);
  const notifAbiertoRef = useRef(false);
  notifAbiertoRef.current = notifAbierto;
  const [nuevas, setNuevas] = useState(new Set());
  const [focoFicha, setFocoFicha] = useState(null);
  const [recomendaciones, setRecomendaciones] = useState([]);
  const [importando, setImportando] = useState(false);
  const [adminAbierto, setAdminAbierto] = useState(false);
  const esAdmin = !!users.find((u) => u.id === currentUser?.id)?.es_admin;
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  // Abrir "Agregar" ya con una película elegida (y cómo marcarla de entrada)
  const [agregarTmdbId, setAgregarTmdbId] = useState(null);
  const [agregarEstado, setAgregarEstado] = useState("vista");
  const [agregarTexto, setAgregarTexto] = useState("");
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [movieToEdit, setMovieToEdit] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState("all"); // all | seen | unseen | watchlist | ranking
  const [genero, setGenero] = useState("");
  const [orden, setOrden] = useState("sugerido");
  const [showReminder, setShowReminder] = useState(false);
  const [pendingRatings, setPendingRatings] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const reminderShownRef = useRef(false);
  const [orderVersion, setOrderVersion] = useState(0);

  const { seccion, fichaId, perfilId, irA, abrirFicha, cerrarFicha, abrirPerfil, cerrarPerfil } = useHashRoute();

  // Carga inicial
  useEffect(() => {
    fetchAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Revisa si hay películas vistas pero sin calificación
  useEffect(() => {
    if (currentUser && movies.length > 0) {
      const pendientes = movies.filter((m) => {
        const vista = m.vistas?.find((v) => v.usuario_id === currentUser.id && v.estado === "vista");
        const rating = m.ratings?.find((r) => r.usuario_id === currentUser.id);
        return vista && !rating;
      });
      if (pendientes.length > 0) {
        setPendingRatings(pendientes);
        // Mostrar el recordatorio una sola vez por sesión, no después de cada voto
        if (!reminderShownRef.current) {
          reminderShownRef.current = true;
          setShowReminder(true);
        }
      } else {
        setPendingRatings([]);
        setShowReminder(false);
      }
    }
  }, [currentUser, movies]);

  // Suscripción a notificaciones en tiempo real
  useEffect(() => {
    if (currentUser?.id) {
      const channel = supabase
        .channel("notifs-changes")
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "notificaciones",
            filter: `usuario_id=eq.${currentUser.id}`,
          },
          (payload) => {
            setNotifications((prev) => (prev.some((n) => n.id === payload.new.id) ? prev : [payload.new, ...prev]));
            if (notifAbiertoRef.current) {
              // Con el panel abierto, llega ya leída pero resaltada como nueva
              setNuevas((prev) => new Set(prev).add(payload.new.id));
              supabase.from("notificaciones").update({ leida: true }).eq("id", payload.new.id).then(() => {});
            } else {
              setSinLeer((c) => c + 1);
            }
          },
        )
        .subscribe();
      return () => supabase.removeChannel(channel);
    } else {
      setNotifications([]);
    }
  }, [currentUser]);

  // Función para cargar todos los datos
  // silencioso: recarga sin la pantalla de "Cargando" (p. ej. después de importar)
  async function fetchAll({ silencioso = false } = {}) {
    try {
      if (!silencioso) setLoading(true);
      setError(null);

      // Sólo lo necesario: nunca el PIN de los demás
      const { data: usuarios, error: userError } = await supabase
        .from("usuarios")
        .select("id, nombre, avatar, plataformas, avisos_off, es_admin")
        .order("nombre");
      if (userError) throw userError;

      const { data: peliculas, error: movieError } = await supabase
        .from("peliculas")
        .select(SELECT_PELICULA)
        .order("titulo");
      if (movieError) throw movieError;

      const { data: sagasData } = await supabase.from("sagas").select("id, nombre, coleccion_tmdb_id");
      setSagas(sagasData || []);

      if (currentUser?.id) {
        const { data: recos } = await supabase
          .from("recomendaciones")
          .select("id, pelicula_id, de_usuario, para_usuario, mensaje")
          .or(`para_usuario.eq.${currentUser.id},de_usuario.eq.${currentUser.id}`);
        setRecomendaciones(recos || []);
      }

      let notifs = [];
      if (currentUser?.id) {
        const { data: notifData, error: notifError } = await supabase
          .from("notificaciones")
          .select("*")
          .eq("usuario_id", currentUser.id)
          .order("created_at", { ascending: false })
          .limit(60);
        if (notifError) throw notifError;
        notifs = notifData || [];
        const { count } = await supabase
          .from("notificaciones")
          .select("id", { count: "exact", head: true })
          .eq("usuario_id", currentUser.id)
          .eq("leida", false);
        setSinLeer(count ?? notifs.filter((n) => !n.leida).length);
      }

      setUsers(usuarios || []);
      setMovies((peliculas || []).map(normalizar));
      setNotifications(notifs);

      if (!currentUser && usuarios?.length > 0) {
        setCurrentUser(usuarios[0]);
      }
    } catch (err) {
      console.error("Error en fetchAll:", err);
      setError("No se pudieron cargar los datos. Por favor, intentá de nuevo.");
    } finally {
      setLoading(false);
    }
  }

  // Diccionario id → nombre
  // Plataformas: filtro, las mías y la disponibilidad compartida
  const [plataforma, setPlataforma] = useState("");
  const [configPlataformas, setConfigPlataformas] = useState(false);
  const [usarDisponibilidad, setUsarDisponibilidad] = useState(false);
  const misPlataformas = users.find((u) => u.id === currentUser?.id)?.plataformas || [];
  const disponibilidad = useDisponibilidad(movies, usarDisponibilidad, (movieId, id) => guardarTmdbId(movieId, id));

  // Mapa cinéfilo: completa (una sola vez por película) los países que falten
  const [progresoPaises, setProgresoPaises] = useState(null);
  const moviesParaPaises = useRef(movies);
  moviesParaPaises.current = movies;
  const asegurarPaises = useCallback(() => {
    if (!moviesParaPaises.current.length) return;
    completarPaises(moviesParaPaises.current, {
      onProgreso: setProgresoPaises,
      onPelicula: (id, cambios) => setMovies((prev) => prev.map((m) => (m.id === id ? { ...m, ...cambios } : m))),
    });
  }, []);
  const hayMovies = movies.length > 0;
  function elegirPlataforma(valor) {
    setPlataforma(valor);
    if (valor) setUsarDisponibilidad(true);
    setOrderVersion((v) => v + 1);
  }
  async function guardarMisPlataformas(lista) {
    const { error } = await supabase.from("usuarios").update({ plataformas: lista }).eq("id", currentUser.id);
    if (error) {
      console.error("No se pudieron guardar tus plataformas:", error);
      alert("No se pudieron guardar tus plataformas. Probá de nuevo.");
      return false;
    }
    setUsers((prev) => prev.map((u) => (u.id === currentUser.id ? { ...u, plataformas: lista } : u)));
    if (lista.length) elegirPlataforma("mias");
    else if (plataforma === "mias") elegirPlataforma("");
    return true;
  }

  // Sagas
  const [sagaAbierta, setSagaAbierta] = useState(null);
  const listaSagas = useMemo(
    () => ordenarSagas(resumenSagas(sagas, movies, currentUser?.id, users)),
    [sagas, movies, currentUser, users],
  );

  const sagasRef = useRef(sagas);
  sagasRef.current = sagas;
  const userNames = useMemo(() => Object.fromEntries(users.map((u) => [u.id, u.nombre])), [users]);
  const generos = useMemo(() => generosDisponibles(movies), [movies]);
  const cantidadQuieroVer = useMemo(
    () => movies.filter((m) => m.quiero_ver.includes(currentUser?.id) && !m.vistas.some((v) => v.usuario_id === currentUser?.id && v.estado === "vista")).length,
    [movies, currentUser],
  );

  // Filtrar películas según el estado de vista del usuario actual
  const busqueda = searchTerm.trim().toLowerCase();
  // Búsqueda flexible: puntaje por película (0 = no coincide), calculado una vez por texto
  const puntajes = useMemo(() => {
    if (!busqueda) return null;
    return new Map(movies.map((m) => [m.id, puntajePelicula(busqueda, m, generoTexto(m))]));
  }, [busqueda, movies]);
  const matchesFilter = (movie) => {
    const vistaUsuario = movie.vistas?.find((v) => v.usuario_id === currentUser?.id)?.estado;

    const matchesEstado =
      filter === "all" ||
      (filter === "seen" && vistaUsuario === "vista") ||
      (filter === "unseen" && vistaUsuario !== "vista") ||
      (filter === "watchlist" && vistaUsuario !== "vista" && movie.quiero_ver.includes(currentUser?.id)) ||
      (filter === "ranking" && (movie.ratings?.length || 0) >= MIN_VOTOS_RANKING);

    const matchesSearch = !puntajes || (puntajes.get(movie.id) || 0) > 0;

    const matchesGenero = !genero || generosDe(movie).includes(genero);

    const matchesPlataforma = cumplePlataforma(disponibilidad.mapa[movie.id], plataforma, misPlataformas);

    return matchesEstado && matchesSearch && matchesGenero && matchesPlataforma;
  };

  // El orden se fija al elegir filtro, género, orden o buscar, y no cambia al
  // votar o marcar. Tocar de nuevo el filtro activo vuelve a ordenar.
  // Mientras se busca, primero lo que mejor coincide (salvo en el ranking)
  const ordenEfectivo = filter === "ranking" ? "ranking" : puntajes && orden === "sugerido" ? "relevancia" : orden;
  const compararRelevancia = (a, b) =>
    (puntajes?.get(b.id) || 0) - (puntajes?.get(a.id) || 0) || compararPorVistas(a, b);
  const orderKey = `${filter}|${searchTerm}|${genero}|${plataforma}|${ordenEfectivo}|${orderVersion}`;
  const filteredMovies = useStableOrder(
    movies,
    matchesFilter,
    ordenEfectivo === "ranking"
      ? compararRanking
      : ordenEfectivo === "relevancia"
        ? compararRelevancia
        : COMPARADORES[orden] || compararPorVistas,
    orderKey,
    filter === "ranking",
  );

  // Sin resultados al buscar: ¿hay en otros filtros? Si no, ofrecer buscarla para agregar
  let sinResultadosBusqueda;
  if (puntajes && filteredMovies.length === 0) {
    const enTodas = movies.filter((m) => puntajes.get(m.id) > 0).length;
    sinResultadosBusqueda =
      enTodas > 0 && (filter !== "all" || genero) ? (
        <div className="space-y-3">
          <p>
            No hay resultados con este filtro, pero hay {enTodas} en todas las películas.
          </p>
          <button
            onClick={() => {
              setGenero("");
              selectFilter("all");
            }}
            className="min-h-[44px] px-4 rounded-md bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
          >
            Ver en todas
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <p>No encontramos «{searchTerm.trim()}» entre las películas cargadas.</p>
          <button
            onClick={() => {
              setAgregarTmdbId(null);
              setAgregarEstado("vista");
              setAgregarTexto(searchTerm.trim());
              setIsAddModalOpen(true);
            }}
            className="min-h-[44px] px-4 rounded-md bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
          >
            Buscarla para agregarla
          </button>
        </div>
      );
  }

  const sagasVisibles = buscarSagas(listaSagas, busqueda);

  function selectFilter(nuevo) {
    setFilter(nuevo);
    setOrderVersion((v) => v + 1);
  }

  // Ficha abierta (por el link #/seccion/p/<id>)
  const fichaMovie = fichaId ? movies.find((m) => String(m.id) === fichaId) : null;
  const perfilUsuario = perfilId ? users.find((u) => String(u.id) === perfilId) : null;
  const abrir = (movie) => abrirFicha(movie.id);

  // -------------------------------
  // Funciones principales
  // -------------------------------

  async function addMovie(payload) {
    if (!currentUser?.id) return false;
    try {
      // Verificar si ya existe (sin distinguir mayúsculas), por título o por
      // título original: así "Hope" y "호프" se reconocen como la misma
      const escapar = (t) => t.replace(/[%_\\]/g, (c) => `\\${c}`);
      const candidatos = [payload.titulo, payload.titulo_original].filter(Boolean);
      let existing = null;
      for (const t of candidatos) {
        for (const columna of ["titulo", "titulo_original"]) {
          if (existing) break;
          const { data, error: checkError } = await supabase
            .from("peliculas")
            .select("id, titulo, agregado_por")
            .ilike(columna, escapar(t))
            .limit(1);
          if (checkError) throw checkError;
          existing = data?.[0] || null;
        }
      }
      if (existing) {
        const quien = userNames[existing.agregado_por] || "alguien del grupo";
        return {
          duplicate: true,
          id: existing.id,
          mensaje: `"${existing.titulo}" ya fue cargada por ${quien}.`,
        };
      }

      const sagaId = payload.coleccion ? await resolverSaga(payload.coleccion) : null;

      const moviePayload = {
        saga_id: sagaId,
        titulo: payload.titulo,
        titulo_original: payload.titulo_original || null,
        genero: payload.genero,
        anio: payload.anio,
        poster: payload.poster,
        agregado_por: currentUser.id,
        sinopsis: payload.sinopsis,
        duracion: payload.duracion,
        director: payload.director,
        tmdb_id: payload.tmdbId || null,
        paises: payload.paises || null,
      };
      const { data: movieData, error: movieError } = await supabase
        .from("peliculas")
        .insert([moviePayload])
        .select(SELECT_PELICULA)
        .single();
      if (movieError) throw movieError;

      let newVistas = [];
      if (payload.vistaEstado) {
        const { data: vistaData, error: vistaError } = await supabase
          .from("vistas")
          .insert([{ usuario_id: currentUser.id, pelicula_id: movieData.id, estado: payload.vistaEstado }])
          .select()
          .single();
        if (vistaError) throw vistaError;
        newVistas = [vistaData];
      }

      const newMovie = { ...normalizar(movieData), vistas: newVistas };
      setMovies((prev) => [newMovie, ...prev]);
      return { ok: true, id: newMovie.id };
    } catch (err) {
      console.error("Error al agregar película:", err);
      return false;
    }
  }

  // Busca la saga de TMDB entre las cargadas (por id o por nombre); si no está, la crea.
  async function resolverSaga({ id, nombre }) {
    try {
      // sagasRef: al sumar varias partes seguidas, la saga recién creada ya cuenta
      const lista = sagasRef.current;
      const existente =
        lista.find((s) => s.coleccion_tmdb_id === id) ||
        lista.find((s) => claveSaga(s.nombre) === claveSaga(nombre));
      if (existente) {
        if (!existente.coleccion_tmdb_id) {
          await supabase.from("sagas").update({ coleccion_tmdb_id: id }).eq("id", existente.id);
        }
        return existente.id;
      }
      const limpio = nombre.replace(/\s*[-–]?\s*(Collection|Colecci[oó]n)\s*$/i, "");
      const { data, error } = await supabase
        .from("sagas")
        .insert({ nombre: limpio, coleccion_tmdb_id: id })
        .select("id, nombre, coleccion_tmdb_id")
        .single();
      if (error) throw error;
      sagasRef.current = [...sagasRef.current, data];
      setSagas((prev) => [...prev, data]);
      return data.id;
    } catch (err) {
      console.error("No se pudo asignar la saga:", err);
      return null;
    }
  }

  async function toggleView(movieId, userId, estado) {
    if (!userId) return;
    try {
      const { data: vistaData, error } = await supabase
        .from("vistas")
        .upsert({ usuario_id: userId, pelicula_id: movieId, estado }, { onConflict: "usuario_id,pelicula_id" })
        .select()
        .single();
      if (error) throw error;

      setMovies((prev) =>
        prev.map((m) =>
          m.id === movieId
            ? {
                ...m,
                vistas: m.vistas.some((v) => v.usuario_id === userId)
                  ? m.vistas.map((v) => (v.usuario_id === userId ? { ...v, estado } : v))
                  : [...m.vistas, vistaData],
              }
            : m,
        ),
      );

      // Si la vio, ya no hace falta tenerla en "Quiero verla"
      const pelicula = movies.find((m) => m.id === movieId);
      if (estado === "vista" && pelicula?.quiero_ver.includes(userId)) {
        await setWatchlist(movieId, false);
      }
    } catch (err) {
      console.error("Error al actualizar vista:", err);
    }
  }

  async function setWatchlist(movieId, quiero) {
    const uid = currentUser?.id;
    if (!uid) return;
    // Se actualiza la pantalla al instante y se revierte si falla
    const aplicar = (valor) =>
      setMovies((prev) =>
        prev.map((m) =>
          m.id === movieId
            ? {
                ...m,
                quiero_ver: valor
                  ? [...m.quiero_ver.filter((x) => x !== uid), uid]
                  : m.quiero_ver.filter((x) => x !== uid),
              }
            : m,
        ),
      );
    aplicar(quiero);
    const { error } = quiero
      ? await supabase
          .from("quiero_ver")
          .upsert({ usuario_id: uid, pelicula_id: movieId }, { onConflict: "usuario_id,pelicula_id" })
      : await supabase.from("quiero_ver").delete().eq("usuario_id", uid).eq("pelicula_id", movieId);
    if (error) {
      console.error("Error al actualizar Quiero verla:", error);
      aplicar(!quiero);
      alert("No se pudo actualizar tu lista. Probá de nuevo.");
    }
  }

  function toggleWatchlist(movieId) {
    const m = movies.find((x) => x.id === movieId);
    return setWatchlist(movieId, !m?.quiero_ver.includes(currentUser?.id));
  }

  function onCommentsCountChange(movieId, n) {
    setMovies((prev) => prev.map((m) => (m.id === movieId ? { ...m, comentariosCount: n } : m)));
  }

  async function deleteMovie(movieId) {
    if (!currentUser?.id) return;
    try {
      const { error } = await supabase
        .from("peliculas")
        .delete()
        .eq("id", movieId)
        .eq("agregado_por", currentUser.id);
      if (error) throw error;
      setMovies((prev) => prev.filter((m) => m.id !== movieId));
    } catch (err) {
      console.error("Error al eliminar película:", err);
      alert("No se pudo eliminar la película.");
    }
  }

  // Guarda el ID de TMDB de una película cargada antes de que existiera esa columna
  async function guardarTmdbId(movieId, tmdbId) {
    setMovies((prev) => prev.map((m) => (m.id === movieId ? { ...m, tmdb_id: tmdbId } : m)));
    const { error } = await supabase.from("peliculas").update({ tmdb_id: tmdbId }).eq("id", movieId).is("tmdb_id", null);
    if (error) console.error("No se pudo guardar el ID de TMDB:", error);
  }

  async function updateMovie(movieId, updatedMovie) {
    if (!currentUser?.id) return false;
    // Si cambió el título o el año, el ID de TMDB guardado puede ser de otra película
    const antes = movies.find((m) => m.id === movieId);
    const cambio =
      antes &&
      (antes.titulo !== updatedMovie.titulo ||
        (antes.titulo_original || null) !== (updatedMovie.titulo_original || null) ||
        Number(antes.anio) !== Number(updatedMovie.anio));
    if (cambio) updatedMovie = { ...updatedMovie, tmdb_id: null };
    try {
      const { error } = await supabase
        .from("peliculas")
        .update({
          titulo: updatedMovie.titulo,
          titulo_original: updatedMovie.titulo_original || null,
          genero: updatedMovie.genero,
          anio: updatedMovie.anio,
          poster: updatedMovie.poster,
          sinopsis: updatedMovie.sinopsis,
          duracion: updatedMovie.duracion,
          director: updatedMovie.director,
          ...(cambio ? { tmdb_id: null } : {}),
        })
        .eq("id", movieId)
        .eq("agregado_por", currentUser.id);
      if (error) throw error;
      setMovies((prev) => prev.map((m) => (m.id === movieId ? { ...m, ...updatedMovie } : m)));
      setIsEditModalOpen(false);
      return true;
    } catch (err) {
      console.error("Error al actualizar película:", err);
      return false;
    }
  }

  async function updateRating(movieId, userId, rating) {
    if (!userId) return;
    try {
      const { error: upsertError } = await supabase
        .from("ratings")
        .upsert({ usuario_id: userId, pelicula_id: movieId, rating }, { onConflict: "usuario_id,pelicula_id" });
      if (upsertError) throw upsertError;

      // Misma forma que en fetchAll: incluye el nombre de quien calificó
      const { data: allRatings, error: ratingsError } = await supabase
        .from("ratings")
        .select("*, usuarios!ratings_usuario_id_fkey(nombre)")
        .eq("pelicula_id", movieId);
      if (ratingsError) throw ratingsError;

      setMovies((prev) => prev.map((m) => (m.id === movieId ? { ...m, ratings: allRatings || [] } : m)));
    } catch (err) {
      console.error("Error al actualizar rating:", err);
    }
  }

  // Quita la puntuación del usuario y deja la película sin calificar.
  // Devuelve true si se borró. Con .select() sabemos si realmente se borró
  // una fila (si la base no lo permite, no da error: simplemente no borra nada).
  async function deleteRating(movieId, userId) {
    if (!userId) return false;
    try {
      const { data, error } = await supabase
        .from("ratings")
        .delete()
        .eq("pelicula_id", movieId)
        .eq("usuario_id", userId)
        .select("usuario_id");
      if (error) throw error;
      if (!data || data.length === 0) {
        throw new Error("La base de datos no permitió borrar la puntuación");
      }
      setMovies((prev) =>
        prev.map((m) =>
          m.id === movieId ? { ...m, ratings: (m.ratings || []).filter((r) => r.usuario_id !== userId) } : m,
        ),
      );
      return true;
    } catch (err) {
      console.error("Error al quitar la puntuación:", err);
      return false;
    }
  }

  // Al abrir el panel: lo que no estaba leído se marca como leído y queda resaltado mientras esté abierto
  async function abrirNotificaciones() {
    const pendientes = notifications.filter((n) => !n.leida).map((n) => n.id);
    setNuevas(new Set(pendientes));
    setNotifAbierto(true);
    if (!sinLeer && !pendientes.length) return;
    setSinLeer(0);
    setNotifications((prev) => prev.map((n) => (n.leida ? n : { ...n, leida: true })));
    const { error } = await supabase
      .from("notificaciones")
      .update({ leida: true })
      .eq("usuario_id", currentUser.id)
      .eq("leida", false);
    if (error) console.error("Error al marcar las notificaciones como leídas:", error);
  }

  async function guardarAvisos(apagados) {
    const { error } = await supabase.from("usuarios").update({ avisos_off: apagados }).eq("id", currentUser.id);
    if (error) {
      console.error("No se pudieron guardar tus avisos:", error);
      alert("No se pudieron guardar tus preferencias. Probá de nuevo.");
      return false;
    }
    setUsers((prev) => prev.map((u) => (u.id === currentUser.id ? { ...u, avisos_off: apagados } : u)));
    return true;
  }

  // Recomendar una película a otros del grupo (el aviso y el "Quiero verla" los hace la base)
  async function recomendar(movieId, paraIds, mensaje) {
    const filas = paraIds.map((para) => ({
      pelicula_id: movieId,
      de_usuario: currentUser.id,
      para_usuario: para,
      mensaje: mensaje || null,
    }));
    const { data, error } = await supabase
      .from("recomendaciones")
      .upsert(filas, { onConflict: "pelicula_id,de_usuario,para_usuario", ignoreDuplicates: true })
      .select("id, pelicula_id, de_usuario, para_usuario, mensaje");
    if (error) {
      console.error("No se pudo recomendar:", error);
      return false;
    }
    setRecomendaciones((prev) => [...prev, ...(data || [])]);
    return true;
  }

  // Quién me recomendó cada película (para la ficha y la tarjeta)
  const recibidasPorPelicula = useMemo(() => {
    const m = {};
    for (const r of recomendaciones) if (r.para_usuario === currentUser?.id) (m[r.pelicula_id] ||= []).push(r);
    return m;
  }, [recomendaciones, currentUser]);

  function irDesdeAviso(destino) {
    if (destino.tipo === "noche") {
      irA("quevemos");
      setTimeout(() => document.getElementById("noche-de-cine")?.scrollIntoView({ behavior: "smooth", block: "start" }), 400);
      return;
    }
    if (!destino.peliculaId) return;
    if (!movies.some((m) => m.id === destino.peliculaId)) {
      alert("Esa película ya no está en la app.");
      return;
    }
    setFocoFicha(destino.foco || null);
    abrirFicha(destino.peliculaId);
  }


  const handleQuickRate = async (movieId, rating) => {
    if (!currentUser?.id) return;
    await updateRating(movieId, currentUser.id, rating);
  };

  if (loading)
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 text-gray-500">
        <div className="w-10 h-10 rounded-full border-4 border-gray-200 border-t-blue-600 animate-spin" />
        Cargando películas…
      </div>
    );
  if (error)
    return (
      <div className="min-h-screen flex items-center justify-center flex-col p-6 text-center">
        <p className="text-red-600">{error}</p>
        <button onClick={fetchAll} className="mt-4 px-4 min-h-[44px] bg-blue-600 text-white rounded hover:bg-blue-700">
          Reintentar
        </button>
      </div>
    );

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar
        currentUser={currentUser}
        onOpenAdd={() => {
          setAgregarTmdbId(null);
          setAgregarEstado("vista");
          setAgregarTexto("");
          setIsAddModalOpen(true);
        }}
        sinLeer={sinLeer}
        onOpenNotifs={abrirNotificaciones}
        onImportar={() => setImportando(true)}
        onAdministrar={esAdmin ? () => setAdminAbierto(true) : null}
        seccion={seccion}
        irA={irA}
        onOpenProfile={abrirPerfil}
      />

      {/* pb extra en el celular para que la barra inferior no tape contenido */}
      <main id="main-content" className="max-w-6xl mx-auto px-4 pt-5 md:pt-8 pb-28 md:pb-10">
        {!currentUser ? (
          <div className="text-center py-12">Por favor, seleccioná un usuario.</div>
        ) : perfilUsuario ? (
          <Profile
            key={perfilUsuario.id}
            user={perfilUsuario}
            users={users}
            movies={movies}
            currentUser={currentUser}
            onOpen={abrir}
            onClose={cerrarPerfil}
            onOpenProfile={abrirPerfil}
            progresoPaises={progresoPaises}
            onAsegurarPaises={hayMovies ? asegurarPaises : undefined}
          />
        ) : seccion === "quevemos" ? (
          <WhatToWatch
                movies={movies}
                users={users}
                currentUser={currentUser}
                userNames={userNames}
                onOpen={abrir}
                disponibilidad={disponibilidad}
                onUsarDisponibilidad={() => setUsarDisponibilidad(true)}
                onAddFromTmdb={(tmdbId) => {
                  setAgregarTmdbId(tmdbId);
                  setAgregarEstado("quiero");
                  setAgregarTexto("");
                  setIsAddModalOpen(true);
                }}
              />
        ) : seccion === "grupo" ? (
          <GroupView
            users={users}
            movies={movies}
            currentUser={currentUser}
            onOpen={abrir}
            onOpenProfile={abrirPerfil}
            progresoPaises={progresoPaises}
            onAsegurarPaises={hayMovies ? asegurarPaises : undefined}
          />
        ) : seccion === "anio" ? (
          <YearInReview movies={movies} users={users} currentUser={currentUser} onOpen={abrir} />
        ) : (
          <>
            <section className="mb-5">
              <div className="flex flex-col md:flex-row md:justify-between md:items-end gap-4">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-bold">Novedades del grupo</h1>
                  <p className="text-sm text-gray-500">Explorá las recomendaciones de los pibes.</p>
                </div>
                <UserStats user={currentUser} movies={movies} />
              </div>
            </section>

            {filter === "all" && !busqueda && !genero && (
              <ForYou movies={movies} users={users} currentUser={currentUser} onOpen={abrir} />
            )}

            <section className="mb-5">
              <MovieFilters
                filter={filter}
                selectFilter={selectFilter}
                searchTerm={searchTerm}
                setSearchTerm={setSearchTerm}
                genero={genero}
                setGenero={setGenero}
                generos={generos}
                orden={orden}
                setOrden={setOrden}
                cantidad={filter === "sagas" ? sagasVisibles.length : filteredMovies.length}
                cantidadQuieroVer={cantidadQuieroVer}
                cantidadSagas={listaSagas.length}
                plataforma={plataforma}
                setPlataforma={elegirPlataforma}
                misPlataformas={misPlataformas}
                onConfigPlataformas={() => setConfigPlataformas(true)}
                progresoPlataformas={disponibilidad.progreso}
              />
            </section>

            {filter === "sagas" ? (
              <SagasView lista={sagasVisibles} onOpen={setSagaAbierta} users={users} currentUser={currentUser} />
            ) : (
            <section>
              <MovieGrid
                movies={filteredMovies}
                currentUser={currentUser}
                userNames={userNames}
                resetKey={orderKey}
                rankingMode={filter === "ranking"}
                toggleView={toggleView}
                updateRating={updateRating}
                toggleWatchlist={toggleWatchlist}
                onOpen={abrir}
                recomendadas={recibidasPorPelicula}
                emptyMessage={
                  sinResultadosBusqueda ||
                  (filter === "watchlist" && !busqueda && !genero
                    ? "Tu lista está vacía. Tocá el marcador de una película para guardarla acá."
                    : plataforma && disponibilidad.progreso
                      ? "Todavía estamos revisando las plataformas…"
                      : plataforma
                        ? "No hay películas con estos filtros en esa plataforma."
                        : undefined)
                }
              />
            </section>
            )}
          </>
        )}
      </main>

      <BottomNav seccion={seccion} irA={irA} />

      {esAdmin && (
        <AdminUsuarios
          open={adminAbierto}
          onClose={() => setAdminAbierto(false)}
          admin={currentUser}
          onCambio={() => fetchAll({ silencioso: true })}
          onPropioPin={(pin) => {
            const nuevo = { ...currentUser, pin };
            setCurrentUser(nuevo);
            try {
              localStorage.setItem("authUser", JSON.stringify(nuevo));
            } catch {
              /* sin almacenamiento */
            }
          }}
        />
      )}

      <ImportarLetterboxd
        open={importando}
        onClose={() => setImportando(false)}
        movies={movies}
        currentUser={currentUser}
        addMovie={addMovie}
        onTerminado={() => fetchAll({ silencioso: true })}
      />

      <NotificationsPanel
        open={notifAbierto}
        onClose={() => {
          setNotifAbierto(false);
          setNuevas(new Set());
        }}
        notifications={notifications}
        nuevas={nuevas}
        movies={movies}
        users={users}
        userNames={userNames}
        apagados={users.find((u) => u.id === currentUser?.id)?.avisos_off || []}
        onGuardarPreferencias={guardarAvisos}
        onIr={irDesdeAviso}
      />

      <MisPlataformas
        open={configPlataformas}
        onClose={() => setConfigPlataformas(false)}
        actuales={misPlataformas}
        onGuardar={guardarMisPlataformas}
      />

      <SagaSheet
        open={!!sagaAbierta}
        onClose={() => setSagaAbierta(null)}
        resumen={listaSagas.find((x) => x.saga.id === sagaAbierta) || null}
        users={users}
        currentUser={currentUser}
        movies={movies}
        onOpenMovie={(m) => {
          setSagaAbierta(null);
          abrir(m);
        }}
        onAddFromTmdb={(tmdbId) => {
          setSagaAbierta(null);
          setAgregarTmdbId(tmdbId);
          setAgregarEstado("vista");
          setAgregarTexto("");
          setIsAddModalOpen(true);
        }}
      />

      <MovieDetail
        key={fichaMovie?.id || "sin-ficha"}
        open={!!fichaMovie}
        movie={fichaMovie}
        onClose={cerrarFicha}
        currentUser={currentUser}
        users={users}
        userNames={userNames}
        toggleView={toggleView}
        updateRating={updateRating}
        deleteRating={deleteRating}
        toggleWatchlist={toggleWatchlist}
        onEdit={(movie) => {
          cerrarFicha();
          setMovieToEdit(movie);
          setIsEditModalOpen(true);
        }}
        onDelete={deleteMovie}
        onCommentsCountChange={onCommentsCountChange}
        movies={movies}
        onOpenMovie={(m) => abrirFicha(m.id, { reemplazar: true })}
        onOpenProfile={abrirPerfil}
        onTmdbId={guardarTmdbId}
        recibidas={fichaMovie ? recibidasPorPelicula[fichaMovie.id] || [] : []}
        enviadas={
          fichaMovie
            ? recomendaciones
                .filter((r) => r.pelicula_id === fichaMovie.id && r.de_usuario === currentUser?.id)
                .map((r) => r.para_usuario)
            : []
        }
        onRecomendar={recomendar}
        foco={focoFicha}
        onFocoUsado={() => setFocoFicha(null)}
        onDisponibilidad={disponibilidad.registrar}
        onOpenSaga={(sagaId) => {
          cerrarFicha();
          setSagaAbierta(sagaId);
        }}
        onAddFromTmdb={(tmdbId) => {
          cerrarFicha();
          setAgregarTmdbId(tmdbId);
          setAgregarEstado("vista");
          setAgregarTexto("");
          setIsAddModalOpen(true);
        }}
        sagaNombre={fichaMovie?.saga_id ? sagas.find((x) => x.id === fichaMovie.saga_id)?.nombre : null}
      />

      <AddMovieSheet
        open={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        inicialTmdbId={agregarTmdbId}
        inicialEstado={agregarEstado}
        inicialTexto={agregarTexto}
        movies={movies}
        userNames={userNames}
        currentUser={currentUser}
        addMovie={addMovie}
        updateRating={updateRating}
        setWatchlist={setWatchlist}
        onAdded={(id, plataformas) => {
          setIsAddModalOpen(false);
          // Lo que se vio al cargarla queda guardado para el filtro de plataformas
          if (plataformas) disponibilidad.registrar(id, plataformas);
          abrirFicha(id);
        }}
        onOpenExisting={(id) => {
          setIsAddModalOpen(false);
          abrirFicha(id);
        }}
      />
      <EditMovieModal
        open={isEditModalOpen}
        setOpen={setIsEditModalOpen}
        movie={movieToEdit}
        updateMovie={updateMovie}
      />

      <RatingReminderModal
        open={showReminder && !fichaMovie}
        onClose={() => setShowReminder(false)}
        movies={pendingRatings}
        userId={currentUser?.id}
        updateRating={handleQuickRate}
      />
    </div>
  );
}
