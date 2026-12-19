// Búsqueda flexible: sin importar tildes, mayúsculas ni el orden de las palabras,
// con títulos incompletos y tolerando errores de tipeo.

const VACIAS = new Set([
  "el", "la", "los", "las", "lo", "un", "una", "unos", "unas", "de", "del", "al", "y", "e", "o", "en", "con", "por", "para",
  "the", "a", "an", "of", "and", "in", "on", "to", "le", "les", "il", "der", "die", "das",
]);

/** "¡El Señor de los Anillos!" → "el senor de los anillos" */
export function normalizar(texto) {
  return (texto || "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/&/g, " y ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function palabras(texto) {
  return normalizar(texto).split(" ").filter(Boolean);
}

/** Palabras que importan para buscar (sin artículos ni preposiciones). */
export function palabrasClave(texto) {
  const todas = palabras(texto);
  const utiles = todas.filter((p) => !VACIAS.has(p));
  return utiles.length ? utiles : todas;
}

/** Distancia de edición (con transposiciones: "interstellar" ~ "intertsellar"). */
export function distancia(a, b, tope = 3) {
  if (Math.abs(a.length - b.length) > tope) return tope + 1;
  const m = a.length;
  const n = b.length;
  let antAnt = null;
  let ant = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const act = [i];
    let minFila = i;
    for (let j = 1; j <= n; j++) {
      const costo = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(ant[j] + 1, act[j - 1] + 1, ant[j - 1] + costo);
      if (antAnt && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, antAnt[j - 2] + 1);
      act.push(v);
      if (v < minFila) minFila = v;
    }
    if (minFila > tope) return tope + 1;
    antAnt = ant;
    ant = act;
  }
  return ant[n];
}

// Cuántos errores se toleran según el largo de la palabra buscada
const tolerancia = (largo) => (largo <= 3 ? 0 : largo <= 5 ? 1 : 2);

/**
 * Qué tan bien una palabra buscada coincide con alguna palabra del texto (0 a 1).
 * 1: igual · 0,9: es el comienzo ("inter" → "interstellar") · 0,8: está adentro
 * · 0,6–0,75: con errores de tipeo (también sobre el comienzo de la palabra).
 */
export function coincidenciaPalabra(buscada, lista) {
  let mejor = 0;
  const tol = tolerancia(buscada.length);
  for (const p of lista) {
    if (p === buscada) return 1;
    if (p.startsWith(buscada)) mejor = Math.max(mejor, buscada.length >= 2 ? 0.9 : 0.5);
    else if (buscada.length >= 3 && p.includes(buscada)) mejor = Math.max(mejor, 0.8);
    if (tol && mejor < 0.75) {
      // contra la palabra entera y contra su comienzo (por si todavía no terminó de escribirla)
      const d = Math.min(
        distancia(buscada, p, tol),
        p.length > buscada.length ? distancia(buscada, p.slice(0, buscada.length), tol) + 0.5 : tol + 1,
      );
      if (d <= tol) mejor = Math.max(mejor, 0.75 - (d - 1) * 0.15);
    }
  }
  return mejor;
}

/**
 * Puntaje de un texto para una búsqueda (0 = no coincide).
 * Tienen que coincidir todas las palabras clave; con 3 o más se perdona una.
 */
export function puntajeTexto(busqueda, texto) {
  const claves = palabrasClave(busqueda);
  if (!claves.length) return 0;
  const lista = palabras(texto);
  if (!lista.length) return 0;
  const notas = claves.map((c) => coincidenciaPalabra(c, lista));
  const faltan = notas.filter((x) => x === 0).length;
  if (faltan > (claves.length >= 3 ? 1 : 0)) return pegado(busqueda, texto);
  let puntaje = notas.reduce((s, x) => s + x, 0) / claves.length;
  const q = normalizar(busqueda);
  const t = normalizar(texto);
  if (t === q) puntaje += 1;
  else if (t.startsWith(q)) puntaje += 0.5;
  else if (q.length >= 3 && t.includes(q)) puntaje += 0.3;
  return puntaje;
}

// Palabras escritas juntas o separadas distinto: "lalaland" ~ "La La Land", "spider man" ~ "Spiderman"
function pegado(busqueda, texto) {
  const q = normalizar(busqueda).replace(/ /g, "");
  const t = normalizar(texto).replace(/ /g, "");
  if (q.length < 4 || !t) return 0;
  if (t.includes(q)) return 0.7;
  const tol = tolerancia(q.length);
  if (tol && Math.abs(t.length - q.length) <= tol && distancia(q, t, tol) <= tol) return 0.6;
  return 0;
}

/**
 * Puntaje de una película cargada en la app. Busca en el título, el título
 * original y el director; el año y el género suman si se escriben (p. ej. "terror 2019").
 * Si nada de eso coincide, mira la sinopsis (con menos peso y sin tolerar errores).
 */
export function puntajePelicula(busqueda, m, generos = "") {
  const claves = palabrasClave(busqueda);
  if (!claves.length) return 0;
  const anio = claves.find((c) => /^(18|19|20)\d\d$/.test(c));
  const resto = anio ? claves.filter((c) => c !== anio) : claves;
  if (anio && String(m.anio) !== anio) return 0;
  if (!resto.length) return anio ? 1 : 0;
  const texto = resto.join(" ");

  const porTitulo = Math.max(puntajeTexto(texto, m.titulo), puntajeTexto(texto, m.titulo_original || "") - 0.05);
  const todo = `${m.titulo} ${m.titulo_original || ""} ${m.director || ""} ${generos}`;
  const porTodo = puntajeTexto(texto, todo) * 0.85;
  const mejor = Math.max(porTitulo, porTodo);
  if (mejor > 0) return mejor;

  // Sinopsis: sólo palabras de 4 letras o más, exactas o como comienzo de palabra
  const largas = resto.filter((c) => c.length >= 4);
  if (!largas.length || largas.length < resto.length / 2) return 0;
  const lista = palabras(m.sinopsis);
  const ok = largas.every((c) => lista.some((p) => p.startsWith(c)));
  return ok ? 0.3 : 0;
}

/** Variantes de una búsqueda para cuando no aparece nada: recorta palabras largas (por errores al final). */
export function variantes(busqueda) {
  const claves = palabrasClave(busqueda);
  const salida = new Set();
  const recortada = claves.map((c) => (c.length >= 6 ? c.slice(0, c.length - 2) : c)).join(" ");
  if (recortada !== claves.join(" ")) salida.add(recortada);
  if (claves.length > 1) {
    const larga = [...claves].sort((a, b) => b.length - a.length)[0];
    if (larga.length >= 4) salida.add(larga.length >= 7 ? larga.slice(0, 5) : larga);
  } else if (claves[0]?.length >= 5) {
    salida.add(claves[0].slice(0, Math.max(4, Math.ceil(claves[0].length * 0.6))));
  }
  return [...salida].filter((v) => v.length >= 3).slice(0, 2);
}
