// Los géneros se guardaron en inglés (TMDB) y algunos en castellano.
// Acá se normalizan para mostrarlos siempre en castellano.

const ETIQUETAS = {
  action: "Acción",
  "acción": "Acción",
  accion: "Acción",
  adventure: "Aventura",
  aventura: "Aventura",
  animation: "Animación",
  "animación": "Animación",
  animacion: "Animación",
  comedy: "Comedia",
  comedia: "Comedia",
  crime: "Crimen",
  crimen: "Crimen",
  documentary: "Documental",
  documental: "Documental",
  drama: "Drama",
  family: "Familia",
  familia: "Familia",
  fantasy: "Fantasía",
  "fantasía": "Fantasía",
  fantasia: "Fantasía",
  history: "Historia",
  historia: "Historia",
  horror: "Terror",
  terror: "Terror",
  music: "Música",
  "música": "Música",
  musica: "Música",
  mystery: "Misterio",
  misterio: "Misterio",
  romance: "Romance",
  "science fiction": "Ciencia ficción",
  "ciencia ficción": "Ciencia ficción",
  "ciencia ficcion": "Ciencia ficción",
  "tv movie": "Película de TV",
  "película de tv": "Película de TV",
  thriller: "Suspenso",
  suspense: "Suspenso",
  suspenso: "Suspenso",
  war: "Bélica",
  guerra: "Bélica",
  "bélica": "Bélica",
  western: "Western",
};

export function traducirGenero(nombre) {
  const limpio = (nombre || "").trim();
  if (!limpio) return null;
  return ETIQUETAS[limpio.toLowerCase()] || limpio;
}

// "Action, Adventure" → ["Acción", "Aventura"] (sin repetidos)
export function generosDe(movie) {
  const lista = (movie?.genero || "")
    .split(",")
    .map(traducirGenero)
    .filter((g) => g && g !== "Desconocido");
  return [...new Set(lista)];
}

export function generoTexto(movie) {
  return generosDe(movie).join(", ");
}

// Todos los géneros presentes en la colección, ordenados alfabéticamente
export function generosDisponibles(movies) {
  const set = new Set();
  movies.forEach((m) => generosDe(m).forEach((g) => set.add(g)));
  return [...set].sort((a, b) => a.localeCompare(b, "es"));
}

export function formatearDuracion(min) {
  if (!min) return null;
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}
