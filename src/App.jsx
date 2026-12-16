import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "./supabaseClient";
import Navbar from "./components/Navbar";
import MovieGrid from "./components/MovieGrid";
import AddMovieModal from "./components/AddMovieModal";
import EditMovieModal from "./components/EditMovieModal";
import UserStats from "./components/UserStats";
import Leaderboard from "./components/Leaderboard";
import RatingReminderModal from "./components/RatingReminderModal";
import { useStableOrder } from "./hooks/useStableOrder";
import { StarIcon } from "@heroicons/react/24/solid";

const MIN_VOTOS_RANKING = 2;

const contarVistas = (m) =>
  (m.vistas || []).filter((v) => v.estado === "vista").length;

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

export default function App({ preselectedUser }) {
  const [users, setUsers] = useState([]);
  const [currentUser, setCurrentUser] = useState(preselectedUser || null);
  const [movies, setMovies] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadTotal, setUnreadTotal] = useState(0);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [movieToEdit, setMovieToEdit] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState("all"); // 'all', 'seen', 'unseen'
  const [showReminder, setShowReminder] = useState(false);
  const [pendingRatings, setPendingRatings] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const reminderShownRef = useRef(false);
  const [orderVersion, setOrderVersion] = useState(0);

  // Carga inicial
  useEffect(() => {
    fetchAll();
  }, []);

  // Revisa si hay películas vistas pero sin calificación
  useEffect(() => {
    if (currentUser && movies.length > 0) {
      const pendientes = movies.filter((m) => {
        const vista = m.vistas?.find(
          (v) => v.usuario_id === currentUser.id && v.estado === "vista",
        );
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
            setNotifications((prev) => [payload.new, ...prev]);
            if (!payload.new?.leida) setUnreadTotal((n) => n + 1);
          },
        )
        .subscribe();
      return () => supabase.removeChannel(channel);
    } else {
      setNotifications([]);
    }
  }, [currentUser]);

  // Función para cargar todos los datos
  async function fetchAll() {
    try {
      setLoading(true);
      setError(null);

      const { data: usuarios, error: userError } = await supabase
        .from("usuarios")
        .select("*")
        .order("nombre");
      if (userError) throw userError;

      const { data: peliculas, error: movieError } = await supabase
        .from("peliculas")
        .select(
          "*, vistas(*), ratings(*, usuarios(nombre)), sinopsis, duracion, director",
        )
        .order("titulo");
      if (movieError) throw movieError;

      const normalizedMovies =
        peliculas?.map((p) => ({
          ...p,
          vistas: p.vistas || [],
          ratings: p.ratings || [],
        })) || [];

      let notifs = [];
      if (currentUser?.id) {
        const { data: notifData, error: notifError } = await supabase
          .from("notificaciones")
          .select("*")
          .eq("usuario_id", currentUser.id)
          .order("created_at", { ascending: false })
          .limit(20);
        if (notifError) throw notifError;
        notifs = notifData || [];

        // Total real de no leídas (la lista sólo trae las 20 más recientes)
        const { count, error: countError } = await supabase
          .from("notificaciones")
          .select("id", { count: "exact", head: true })
          .eq("usuario_id", currentUser.id)
          .not("leida", "is", true);
        if (countError) throw countError;
        setUnreadTotal(count || 0);
      }

      setUsers(usuarios || []);
      setMovies(normalizedMovies);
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

  // Diccionario id → nombre para mostrar quién cargó cada película
  // y quién calificó, sin depender de que la consulta traiga el join
  const userNames = useMemo(
    () => Object.fromEntries(users.map((u) => [u.id, u.nombre])),
    [users],
  );

  // Filtrar películas según el estado de vista del usuario actual
  const matchesFilter = (movie) => {
    const vistaUsuario = movie.vistas?.find(
      (v) => v.usuario_id === currentUser?.id,
    )?.estado;

    const matchesEstado =
      filter === "all" ||
      (filter === "seen" && vistaUsuario === "vista") ||
      (filter === "unseen" && vistaUsuario !== "vista") ||
      (filter === "ranking" &&
        (movie.ratings?.length || 0) >= MIN_VOTOS_RANKING);

    const matchesSearch = movie.titulo
      .toLowerCase()
      .includes(searchTerm.toLowerCase());

    return matchesEstado && matchesSearch;
  };

  // El orden se fija al elegir filtro o buscar, y no cambia al votar o marcar.
  // Tocar de nuevo el filtro activo vuelve a ordenar (por ejemplo, para
  // actualizar el ranking después de votar).
  const orderKey = `${filter}|${searchTerm}|${orderVersion}`;
  const filteredMovies = useStableOrder(
    movies,
    matchesFilter,
    filter === "ranking" ? compararRanking : compararPorVistas,
    orderKey,
    filter === "ranking",
  );

  function selectFilter(nuevo) {
    setFilter(nuevo);
    setOrderVersion((v) => v + 1);
  }

  // -------------------------------
  // Funciones principales
  // -------------------------------
  async function addMovie(payload) {
    if (!currentUser?.id) return false;
    try {
      // ✅ Verificar si ya existe una película con ese título (case-insensitive)
      const { data: existing, error: checkError } = await supabase
        .from("peliculas")
        .select("id, titulo, agregado_por, usuarios(nombre)")
        .ilike("titulo", payload.titulo)
        .maybeSingle();

      if (checkError) throw checkError;

      if (existing) {
        const quien = existing.usuarios?.nombre || "alguien del grupo";
        return {
          duplicate: true,
          mensaje: `"${existing.titulo}" ya fue cargada por ${quien}.`,
        };
      }

      const moviePayload = {
        titulo: payload.titulo,
        genero: payload.genero,
        anio: payload.anio,
        poster: payload.poster,
        agregado_por: currentUser.id,
        sinopsis: payload.sinopsis,
        duracion: payload.duracion,
        director: payload.director,
      };
      const { data: movieData, error: movieError } = await supabase
        .from("peliculas")
        .insert([moviePayload])
        .select(
          "*, vistas(*), ratings(*, usuarios(nombre)), sinopsis, duracion, director",
        )
        .single();
      if (movieError) throw movieError;

      let newVistas = [];
      if (payload.vistaEstado) {
        const { data: vistaData, error: vistaError } = await supabase
          .from("vistas")
          .insert([
            {
              usuario_id: currentUser.id,
              pelicula_id: movieData.id,
              estado: payload.vistaEstado,
            },
          ])
          .select()
          .single();
        if (vistaError) throw vistaError;
        newVistas = [vistaData];
      }

      const newMovie = { ...movieData, vistas: newVistas, ratings: [] };
      setMovies((prev) => [newMovie, ...prev]);
      return true;
    } catch (err) {
      console.error("Error al agregar película:", err);
      return false;
    }
  }

  async function toggleView(movieId, userId, estado) {
    if (!userId) return;
    try {
      const { data: vistaData, error } = await supabase
        .from("vistas")
        .upsert(
          { usuario_id: userId, pelicula_id: movieId, estado },
          { onConflict: "usuario_id,pelicula_id" },
        )
        .select()
        .single();
      if (error) throw error;

      setMovies((prev) =>
        prev.map((m) =>
          m.id === movieId
            ? {
                ...m,
                vistas: m.vistas.some((v) => v.usuario_id === userId)
                  ? m.vistas.map((v) =>
                      v.usuario_id === userId ? { ...v, estado } : v,
                    )
                  : [...m.vistas, vistaData],
              }
            : m,
        ),
      );
    } catch (err) {
      console.error("Error al actualizar vista:", err);
    }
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
    }
  }

  async function updateMovie(movieId, updatedMovie) {
    if (!currentUser?.id) return false;
    try {
      // Si cambió el título o el año, puede ser otra película:
      // se borra el ID de TMDB para que se vuelva a buscar
      const anterior = movies.find((m) => m.id === movieId);
      const cambioPelicula =
        anterior &&
        (anterior.titulo !== updatedMovie.titulo ||
          (anterior.anio ?? null) !== (updatedMovie.anio ?? null));
      const extra = cambioPelicula ? { tmdb_id: null } : {};

      const { error } = await supabase
        .from("peliculas")
        .update({
          titulo: updatedMovie.titulo,
          genero: updatedMovie.genero,
          anio: updatedMovie.anio,
          poster: updatedMovie.poster,
          sinopsis: updatedMovie.sinopsis,
          duracion: updatedMovie.duracion,
          director: updatedMovie.director,
          ...extra,
        })
        .eq("id", movieId)
        .eq("agregado_por", currentUser.id);
      if (error) throw error;
      setMovies((prev) =>
        prev.map((m) =>
          m.id === movieId ? { ...m, ...updatedMovie, ...extra } : m,
        ),
      );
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
        .upsert(
          { usuario_id: userId, pelicula_id: movieId, rating },
          { onConflict: "usuario_id,pelicula_id" },
        );
      if (upsertError) throw upsertError;

      // Misma forma que en fetchAll: incluye el nombre de quien calificó
      const { data: allRatings, error: ratingsError } = await supabase
        .from("ratings")
        .select("*, usuarios(nombre)")
        .eq("pelicula_id", movieId);
      if (ratingsError) throw ratingsError;

      setMovies((prev) =>
        prev.map((m) =>
          m.id === movieId ? { ...m, ratings: allRatings || [] } : m,
        ),
      );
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
          m.id === movieId
            ? {
                ...m,
                ratings: (m.ratings || []).filter(
                  (r) => r.usuario_id !== userId,
                ),
              }
            : m,
        ),
      );
      return true;
    } catch (err) {
      console.error("Error al quitar la puntuación:", err);
      return false;
    }
  }

  async function markAsRead(notificationId) {
    if (!currentUser?.id) return;
    try {
      const { error } = await supabase
        .from("notificaciones")
        .update({ leida: true })
        .eq("id", notificationId)
        .eq("usuario_id", currentUser.id);
      if (error) throw error;

      setNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, leida: true } : n)),
      );
      setUnreadTotal((n) => Math.max(0, n - 1));
    } catch (err) {
      console.error("Error al marcar notificación como leída:", err);
    }
  }

  // Marca como leídas TODAS las del usuario en la base,
  // no sólo las 20 que se muestran en la lista
  async function markAllAsRead() {
    if (!currentUser?.id) return false;
    try {
      const { error } = await supabase
        .from("notificaciones")
        .update({ leida: true })
        .eq("usuario_id", currentUser.id)
        .not("leida", "is", true);
      if (error) throw error;

      setNotifications((prev) => prev.map((n) => ({ ...n, leida: true })));
      setUnreadTotal(0);
      return true;
    } catch (err) {
      console.error("Error al marcar todas como leídas:", err);
      return false;
    }
  }

  // Guarda el ID de TMDB que se encontró al abrir la ficha, para no
  // tener que buscarlo de nuevo la próxima vez (ni en otros dispositivos)
  async function saveTmdbId(movieId, tmdbId) {
    setMovies((prev) =>
      prev.map((m) => (m.id === movieId ? { ...m, tmdb_id: tmdbId } : m)),
    );
    const { error } = await supabase
      .from("peliculas")
      .update({ tmdb_id: tmdbId })
      .eq("id", movieId)
      .is("tmdb_id", null);
    if (error) console.error("Error al guardar tmdb_id:", error);
  }

  const [savingRatings, setSavingRatings] = useState({});
  const handleQuickRate = async (movieId, rating) => {
    if (!currentUser?.id) return;
    setSavingRatings((s) => ({ ...s, [movieId]: true }));
    try {
      await updateRating(movieId, currentUser.id, rating);
    } finally {
      setSavingRatings((s) => {
        const copy = { ...s };
        delete copy[movieId];
        return copy;
      });
    }
  };

  if (loading)
    return (
      <div className="min-h-screen flex items-center justify-center">
        Cargando datos...
      </div>
    );
  if (error)
    return (
      <div className="min-h-screen flex items-center justify-center flex-col">
        <p className="text-red-500">{error}</p>
        <button
          onClick={fetchAll}
          className="mt-4 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
        >
          Reintentar
        </button>
      </div>
    );

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar
        currentUser={currentUser}
        onOpenAdd={() => setIsAddModalOpen(true)}
        notifications={notifications}
        markAsRead={markAsRead}
        markAllAsRead={markAllAsRead}
        unreadTotal={unreadTotal}
      />
      <main id="main-content" className="max-w-6xl mx-auto px-4 py-8">
        <section className="mb-6">
          <div className="flex flex-col md:flex-row md:justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold">Novedades del grupo</h1>
              <p className="text-sm text-gray-500">
                Explorá las recomendaciones de los pibes.
              </p>
            </div>
            <UserStats user={currentUser} movies={movies} />
          </div>

          {/* Filtros */}
          <div className="mt-4 flex flex-wrap gap-2 justify-center md:justify-start items-center">
            <button
              onClick={() => selectFilter("all")}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-all duration-200 ${
                filter === "all"
                  ? "bg-gray-200 text-gray-800"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              Todas
            </button>
            <button
              onClick={() => selectFilter("seen")}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-all duration-200 ${
                filter === "seen"
                  ? "bg-green-600 text-white"
                  : "bg-green-100 text-green-600 hover:bg-green-200"
              }`}
            >
              Vistas
            </button>
            <button
              onClick={() => selectFilter("unseen")}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-all duration-200 ${
                filter === "unseen"
                  ? "bg-red-500 text-white"
                  : "bg-red-100 text-red-500 hover:bg-red-200"
              }`}
            >
              No vistas
            </button>
            <button
              onClick={() => selectFilter("ranking")}
              title={`Películas con ${MIN_VOTOS_RANKING} o más votos, ordenadas por promedio`}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-all duration-200 flex items-center gap-1 ${
                filter === "ranking"
                  ? "bg-amber-500 text-white"
                  : "bg-amber-100 text-amber-700 hover:bg-amber-200"
              }`}
            >
              <StarIcon className="w-4 h-4" /> Mejor valoradas
            </button>
            <input
              type="text"
              placeholder="Buscar por título..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="px-4 py-2 rounded-md text-sm border border-gray-300 focus:border-blue-500 focus:outline-none flex-1 md:flex-none md:w-64"
            />
          </div>
        </section>

        <section className="mb-8">
          {currentUser ? (
            <MovieGrid
              movies={filteredMovies}
              currentUser={currentUser}
              userNames={userNames}
              resetKey={orderKey}
              rankingMode={filter === "ranking"}
              toggleView={toggleView}
              onDelete={deleteMovie}
              onEdit={(movie) => {
                setMovieToEdit(movie);
                setIsEditModalOpen(true);
              }}
              updateRating={updateRating}
              deleteRating={deleteRating}
              saveTmdbId={saveTmdbId}
            />
          ) : (
            <div className="text-center py-12">
              Por favor, selecciona un usuario.
            </div>
          )}
        </section>
        <Leaderboard users={users} movies={movies} />
      </main>

      <AddMovieModal
        open={isAddModalOpen}
        setOpen={setIsAddModalOpen}
        addMovie={addMovie}
      />
      <EditMovieModal
        open={isEditModalOpen}
        setOpen={setIsEditModalOpen}
        movie={movieToEdit}
        updateMovie={updateMovie}
      />

      <RatingReminderModal
        open={showReminder}
        onClose={() => setShowReminder(false)}
        movies={pendingRatings}
        userId={currentUser?.id}
        updateRating={handleQuickRate}
      />
    </div>
  );
}
