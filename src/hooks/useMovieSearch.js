import { useState, useEffect } from "react";

export function useMovieSearch(titulo, isSelecting = false, setIsSelecting) {
  const [suggestions, setSuggestions] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);

  useEffect(() => {
    if (!titulo || titulo.length < 3 || isSelecting) {
      if (!isSelecting) setSuggestions([]);
      return;
    }

    const searchMovies = async () => {
      setSearchLoading(true);
      try {
        const apiKey = import.meta.env.VITE_TMDB_API_KEY;
       
        if (!apiKey) {
          console.error('❌ TMDB API Key no configurada. Revisa tu .env');
          setSearchLoading(false);
          return;
        }

        const [esResponse, enResponse] = await Promise.all([
          fetch(
            `https://api.themoviedb.org/3/search/movie?api_key=${apiKey}&query=${encodeURIComponent(titulo)}&language=es-ES&include_adult=false`
          ),
          fetch(
            `https://api.themoviedb.org/3/search/movie?api_key=${apiKey}&query=${encodeURIComponent(titulo)}&language=en-US&include_adult=false`
          )
        ]);

        const [esData, enData] = await Promise.all([
          esResponse.json(),
          enResponse.json()
        ]);

        const combined = [
          ...(esData.results || []),
          ...enData.results.filter(enMovie =>
            !esData.results.some(esMovie =>
              esMovie.title.toLowerCase() === enMovie.title.toLowerCase()
            )
          )
        ].slice(0, 5);

        setSuggestions(combined);
      } catch (error) {
        console.error('Error buscando películas:', error);
        setSuggestions([]);
      }
      setSearchLoading(false);
    };

    const timeoutId = setTimeout(searchMovies, 300);
    return () => clearTimeout(timeoutId);
  }, [titulo, isSelecting]);

  const handleSuggestionSelect = async (
    suggestion,
    setTitulo,
    setGenero,
    setAnio,
    setPoster,
    setIsSelecting,
    setSinopsis,
    setDuracion,
    setDirector,
    setTituloOriginal = () => {},
    setColeccion = () => {}
  ) => {
    // Título principal: el original si está en letras latinas; si no (japonés,
    // coreano, etc.), el título internacional en inglés, y el original aparte.
    const original = suggestion.original_title || suggestion.title;
    const originalEsLatino = SOLO_LATINO_TITULO.test(original);

    setIsSelecting(true);
    setSuggestions([]);
    setColeccion(null);

    setTitulo(originalEsLatino ? original : suggestion.title || original);
    setTituloOriginal(originalEsLatino ? "" : original);
    if (!originalEsLatino) {
      tituloEnIngles(suggestion.id).then((t) => t && SOLO_LATINO_TITULO.test(t) && setTitulo(t));
    }
    setGenero(suggestion.genre_ids?.map(getGenreName).join(', ') || '');
    setAnio(suggestion.release_date ? suggestion.release_date.split('-')[0] : '');

    try {
      const apiKey = import.meta.env.VITE_TMDB_API_KEY;
      const movieId = suggestion.id;

      // ✅ Detalles en español
      const detailsResponse = await fetch(
        `https://api.themoviedb.org/3/movie/${movieId}?api_key=${apiKey}&language=es-ES`
      );
      const details = await detailsResponse.json();
      setSinopsis(details.overview || 'Sin sinopsis disponible');
      setDuracion(details.runtime || 0);

      // ✅ Buscar el poster "original" o en inglés
      const imagesResponse = await fetch(
        `https://api.themoviedb.org/3/movie/${movieId}/images?api_key=${apiKey}`
      );
      const images = await imagesResponse.json();

      const posterPath =
        images.posters.find(p => p.iso_639_1 === "en")?.file_path ||
        images.posters.find(p => p.iso_639_1 === null)?.file_path ||
        images.posters[0]?.file_path;

      setPoster(posterPath ? `https://image.tmdb.org/t/p/w500${posterPath}` : "");

      // ✅ Director en español
      const creditsResponse = await fetch(
        `https://api.themoviedb.org/3/movie/${movieId}/credits?api_key=${apiKey}&language=es-ES`
      );
      const credits = await creditsResponse.json();
      // Saga: TMDB la llama "colección". Se pide el nombre en inglés para
      // poder emparejarla con las sagas ya cargadas.
      if (details.belongs_to_collection) {
        try {
          const enRes = await fetch(`https://api.themoviedb.org/3/movie/${movieId}?api_key=${apiKey}&language=en-US`);
          const en = await enRes.json();
          const col = en.belongs_to_collection || details.belongs_to_collection;
          setColeccion({ id: col.id, nombre: col.name });
        } catch {
          setColeccion({ id: details.belongs_to_collection.id, nombre: details.belongs_to_collection.name });
        }
      }

      const persona = credits.crew?.find(person => person.job === 'Director');
      setDirector(persona ? await nombreEnLetrasLatinas(persona, apiKey) : 'Desconocido');

    } catch (error) {
      console.error('Error fetching detalles de película:', error);
      setSinopsis('Sin sinopsis disponible');
      setDuracion(0);
      setPoster('');
      setDirector('Desconocido');
    }
  };

  return {
    suggestions,
    searchLoading,
    handleSuggestionSelect
  };
}

// Títulos: letras latinas, números y signos habituales
const SOLO_LATINO_TITULO = /^[\p{Script=Latin}\p{N}\p{P}\p{S}\s]+$/u;

async function tituloEnIngles(movieId) {
  try {
    const apiKey = import.meta.env.VITE_TMDB_API_KEY;
    const res = await fetch(`https://api.themoviedb.org/3/movie/${movieId}?api_key=${apiKey}&language=en-US`);
    const data = await res.json();
    return data.title || null;
  } catch {
    return null;
  }
}

// Letras latinas, con tildes y signos habituales en nombres (Kōji, Satō, Na Hong-jin)
const SOLO_LATINO = /^[\p{Script=Latin}\s.'’-]+$/u;

/**
 * TMDB a veces guarda el nombre del director en su alfabeto original
 * (白石晃士, 나홍진). Para poder relacionar sus películas, se busca una
 * versión en letras latinas entre sus otros nombres conocidos.
 */
export async function nombreEnLetrasLatinas(persona, apiKey) {
  if (SOLO_LATINO.test(persona.name)) return persona.name;
  try {
    const res = await fetch(`https://api.themoviedb.org/3/person/${persona.id}?api_key=${apiKey}&language=en-US`);
    const data = await res.json();
    const candidatos = [data.name, ...(data.also_known_as || [])].filter(Boolean);
    return candidatos.find((n) => SOLO_LATINO.test(n)) || persona.name;
  } catch {
    return persona.name;
  }
}

export function getGenreName(id) {
  const genres = {
    28: 'Acción', 12: 'Aventura', 16: 'Animación', 35: 'Comedia', 80: 'Crimen',
    99: 'Documental', 18: 'Drama', 10751: 'Familia', 14: 'Fantasía', 36: 'Historia',
    27: 'Terror', 10402: 'Música', 9648: 'Misterio', 10749: 'Romance', 878: 'Ciencia Ficción',
    10770: 'Película de TV', 53: 'Suspenso', 10752: 'Bélica', 37: 'Western'
  };
  return genres[id] || 'Desconocido';
}
