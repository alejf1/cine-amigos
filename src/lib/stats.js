// Cálculos de estadísticas del grupo. Funciones puras: reciben los datos
// que ya están cargados en la app y no consultan la base.

import { generosDe } from "./generos";

export const MIN_EN_COMUN = 3; // películas puntuadas por ambos para medir afinidad

export const promedio = (m) => {
  const r = m.ratings || [];
  return r.length ? r.reduce((s, x) => s + x.rating, 0) / r.length : 0;
};

export const ratingDe = (m, userId) =>
  m.ratings?.find((r) => r.usuario_id === userId)?.rating ?? null;

export const vio = (m, userId) =>
  m.vistas?.some((v) => v.usuario_id === userId && v.estado === "vista") ?? false;

export const quiereVer = (m, userId) => m.quiero_ver?.includes(userId) ?? false;

const enAnio = (iso, anio) => !!iso && new Date(iso).getFullYear() === anio;

/**
 * Afinidad entre dos personas: qué tan parecido puntúan las películas
 * que ambos puntuaron. 100% = mismas estrellas en todas.
 * Devuelve { porcentaje, enComun } o null si tienen pocas en común.
 */
export function afinidad(movies, a, b, filtro = () => true) {
  let suma = 0;
  let n = 0;
  for (const m of movies) {
    const ra = m.ratings?.find((r) => r.usuario_id === a);
    const rb = m.ratings?.find((r) => r.usuario_id === b);
    if (ra && rb && filtro(m, ra, rb)) {
      suma += Math.abs(ra.rating - rb.rating);
      n++;
    }
  }
  if (n < MIN_EN_COMUN) return { porcentaje: null, enComun: n };
  return { porcentaje: Math.round((1 - suma / n / 4) * 100), enComun: n };
}

export function afinidadesDe(userId, users, movies) {
  return users
    .filter((u) => u.id !== userId)
    .map((u) => ({ usuario: u, ...afinidad(movies, userId, u.id) }))
    .sort((x, y) => (y.porcentaje ?? -1) - (x.porcentaje ?? -1));
}

export function duoMasAfin(users, movies) {
  let mejor = null;
  for (let i = 0; i < users.length; i++) {
    for (let j = i + 1; j < users.length; j++) {
      const af = afinidad(movies, users[i].id, users[j].id);
      if (af.porcentaje !== null && (!mejor || af.porcentaje > mejor.porcentaje)) {
        mejor = { a: users[i], b: users[j], ...af };
      }
    }
  }
  return mejor;
}

/** Películas con votos más dispares (diferencia entre la mayor y la menor nota). */
export function masPolemicas(movies, cantidad = 3) {
  return movies
    .filter((m) => (m.ratings?.length || 0) >= 2)
    .map((m) => {
      const notas = m.ratings.map((r) => r.rating);
      const media = notas.reduce((s, x) => s + x, 0) / notas.length;
      const desvio = Math.sqrt(notas.reduce((s, x) => s + (x - media) ** 2, 0) / notas.length);
      return { movie: m, diferencia: Math.max(...notas) - Math.min(...notas), desvio };
    })
    .filter((x) => x.diferencia >= 2)
    .sort((x, y) => y.diferencia - x.diferencia || y.desvio - x.desvio)
    .slice(0, cantidad);
}

/** Promedio que pone cada uno, del más exigente al más generoso. */
export function exigencia(users, movies, minimo = 5) {
  return users
    .map((u) => {
      const notas = movies.map((m) => ratingDe(m, u.id)).filter((x) => x !== null);
      return {
        usuario: u,
        cantidad: notas.length,
        promedio: notas.length ? notas.reduce((s, x) => s + x, 0) / notas.length : null,
      };
    })
    .filter((x) => x.cantidad >= minimo)
    .sort((a, b) => a.promedio - b.promedio);
}

/** Años con actividad (votos o películas cargadas), del más reciente al más viejo. */
export function aniosConActividad(movies) {
  const set = new Set();
  movies.forEach((m) => {
    if (m.created_at) set.add(new Date(m.created_at).getFullYear());
    m.ratings?.forEach((r) => r.created_at && set.add(new Date(r.created_at).getFullYear()));
  });
  return [...set].sort((a, b) => b - a);
}

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/**
 * Resumen anual. La fecha de un voto es cuándo se puntuó la película por
 * primera vez (se usa como "cuándo la vio", porque las vistas viejas no
 * tienen fecha).
 */
export function resumenAnual(anio, user, users, movies) {
  // --- Personal ---
  const misVotos = [];
  movies.forEach((m) => {
    const r = m.ratings?.find((x) => x.usuario_id === user.id);
    if (r && enAnio(r.created_at, anio)) misVotos.push({ movie: m, rating: r.rating, fecha: r.created_at });
  });
  const promedioMio = misVotos.length
    ? misVotos.reduce((s, x) => s + x.rating, 0) / misVotos.length
    : null;
  const porNota = [...misVotos].sort((a, b) => b.rating - a.rating || promedio(b.movie) - promedio(a.movie));
  const favoritas = porNota.filter((x) => x.rating === porNota[0]?.rating).slice(0, 3);
  const peor = porNota.length > 1 ? porNota[porNota.length - 1] : null;

  const conteoGeneros = {};
  misVotos.forEach(({ movie }) => generosDe(movie).forEach((g) => (conteoGeneros[g] = (conteoGeneros[g] || 0) + 1)));
  const generosTop = Object.entries(conteoGeneros)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([g, n]) => ({ genero: g, cantidad: n }));

  const porMes = Array(12).fill(0);
  misVotos.forEach((x) => porMes[new Date(x.fecha).getMonth()]++);
  const maxMes = Math.max(...porMes);
  const mesMasActivo = maxMes > 0 ? { mes: MESES[porMes.indexOf(maxMes)], cantidad: maxMes } : null;

  const subidasMias = movies.filter((m) => m.agregado_por === user.id && enAnio(m.created_at, anio));

  const filtroAnio = (m, ra) => enAnio(ra.created_at, anio);
  const compinche = users
    .filter((u) => u.id !== user.id)
    .map((u) => ({ usuario: u, ...afinidad(movies, user.id, u.id, filtroAnio) }))
    .filter((x) => x.porcentaje !== null)
    .sort((a, b) => b.porcentaje - a.porcentaje)[0] || null;

  // --- Grupo ---
  const cargadasDelAnio = movies.filter((m) => enAnio(m.created_at, anio));
  const votosDelAnio = movies.reduce(
    (s, m) => s + (m.ratings?.filter((r) => enAnio(r.created_at, anio)).length || 0),
    0,
  );
  const conVotos = cargadasDelAnio.filter((m) => (m.ratings?.length || 0) >= 2);
  const ordenadas = [...conVotos].sort((a, b) => promedio(b) - promedio(a) || b.ratings.length - a.ratings.length);
  const mejorDelAnio = ordenadas[0] || null;
  const peorDelAnio = ordenadas.length > 1 ? ordenadas[ordenadas.length - 1] : null;
  const polemicaDelAnio = masPolemicas(cargadasDelAnio, 1)[0] || null;

  const ranking = (fn) =>
    users
      .map((u) => ({ usuario: u, cantidad: fn(u) }))
      .filter((x) => x.cantidad > 0)
      .sort((a, b) => b.cantidad - a.cantidad);
  const quienSubioMas = ranking((u) => cargadasDelAnio.filter((m) => m.agregado_por === u.id).length);
  const quienVotoMas = ranking(
    (u) => movies.filter((m) => m.ratings?.some((r) => r.usuario_id === u.id && enAnio(r.created_at, anio))).length,
  );

  return {
    anio,
    personal: {
      votos: misVotos.length,
      promedio: promedioMio,
      favoritas,
      peor,
      generosTop,
      mesMasActivo,
      subidas: subidasMias.length,
      compinche,
    },
    grupo: {
      cargadas: cargadasDelAnio.length,
      votos: votosDelAnio,
      mejor: mejorDelAnio,
      peor: peorDelAnio,
      polemica: polemicaDelAnio,
      quienSubioMas,
      quienVotoMas,
    },
  };
}

/**
 * "¿Qué vemos hoy?": películas que ninguno de los elegidos vio, ordenadas
 * por cuántos de ellos la quieren ver y por lo que opinaron los demás.
 */
export function sugerencias(movies, elegidos, { genero = "", duracionMax = 0, disponible = null } = {}) {
  return movies
    .filter((m) => !disponible || disponible(m))
    .filter((m) => !elegidos.some((id) => vio(m, id)))
    .filter((m) => !m.anio || m.anio <= new Date().getFullYear()) // las que todavía no se estrenaron, no
    .filter((m) => !genero || generosDe(m).includes(genero))
    .filter((m) => !duracionMax || (m.duracion && m.duracion <= duracionMax))
    .map((m) => {
      const quieren = elegidos.filter((id) => quiereVer(m, id));
      const votos = m.ratings?.length || 0;
      const prom = promedio(m);
      // Querer verla pesa más que todo; luego la opinión de quienes la vieron
      const puntaje = quieren.length * 10 + (votos ? prom : 2.5) + Math.min(votos, 4) * 0.1;
      return { movie: m, quieren, votos, promedio: prom, puntaje };
    })
    .sort((a, b) => b.puntaje - a.puntaje || a.movie.titulo.localeCompare(b.movie.titulo));
}

// --- Del mismo director ---

// "Kōji Shiraishi" y "Koji  Shiraishi" cuentan como el mismo director
export function normalizarNombre(nombre) {
  return (nombre || "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

const SIN_DIRECTOR = new Set(["", "desconocido"]);

/** Otras películas de la colección con el mismo director. */
export function delMismoDirector(movie, movies) {
  const clave = normalizarNombre(movie?.director);
  if (SIN_DIRECTOR.has(clave)) return [];
  return movies
    .filter((m) => m.id !== movie.id && normalizarNombre(m.director) === clave)
    .sort((a, b) => (b.anio || 0) - (a.anio || 0));
}

/**
 * La mejor película del mismo director que el usuario todavía no vio:
 * primero las que tiene en "Quiero verla", después las mejor votadas por el grupo.
 */
export function recomendacionPorDirector(movie, movies, userId) {
  const candidatas = delMismoDirector(movie, movies).filter((m) => !vio(m, userId));
  if (!candidatas.length) return null;
  return [...candidatas].sort(
    (a, b) =>
      quiereVer(b, userId) - quiereVer(a, userId) ||
      (b.ratings?.length > 0) - (a.ratings?.length > 0) ||
      promedio(b) - promedio(a) ||
      (b.ratings?.length || 0) - (a.ratings?.length || 0) ||
      a.titulo.localeCompare(b.titulo),
  )[0];
}

// --- Para vos ---

/**
 * Películas que no viste y que tus amigos más afines puntuaron con 4 o 5.
 * Cada voto pesa según cuánto se parece ese amigo a vos al puntuar
 * (si todavía no hay datos de afinidad con alguien, cuenta a la mitad).
 */
export function paraVos(userId, users, movies, cantidad = 10) {
  const afinidadPor = Object.fromEntries(
    afinidadesDe(userId, users, movies).map((a) => [a.usuario.id, a.porcentaje ?? 50]),
  );
  const amigos = users.filter((u) => u.id !== userId);

  return movies
    .filter((m) => !vio(m, userId))
    .map((m) => {
      let puntaje = 0;
      let motivo = null;
      let fans = 0;
      for (const u of amigos) {
        const r = ratingDe(m, u.id);
        if (r === null || r < 4) continue;
        const afin = afinidadPor[u.id] ?? 50;
        const peso = (r - 3) * (afin / 100);
        puntaje += peso;
        fans++;
        if (!motivo || peso > motivo.peso) motivo = { usuario: u, rating: r, porcentaje: afin, peso };
      }
      // Un empujón si ya la tenés en "Quiero verla"
      if (puntaje > 0 && quiereVer(m, userId)) puntaje += 0.25;
      return { movie: m, puntaje, motivo, fans };
    })
    .filter((x) => x.puntaje > 0)
    .sort((a, b) => b.puntaje - a.puntaje || promedio(b.movie) - promedio(a.movie))
    .slice(0, cantidad);
}

// --- Perfil, diario y horas de cine ---

/** Fecha en que alguien vio una película: la de la vista o, si no tiene, la de su primer voto. */
export function fechaVista(m, userId) {
  const v = m.vistas?.find((x) => x.usuario_id === userId && x.estado === "vista");
  if (!v) return null;
  const r = m.ratings?.find((x) => x.usuario_id === userId);
  return v.created_at || r?.created_at || null;
}

/** Horas de películas vistas (con duración cargada); si se pasa un año, sólo las de ese año. */
export function horasDeCine(userId, movies, anio = null) {
  let minutos = 0;
  for (const m of movies) {
    if (!vio(m, userId) || !m.duracion) continue;
    if (anio !== null) {
      const f = fechaVista(m, userId);
      if (!f || new Date(f).getFullYear() !== anio) continue;
    }
    minutos += m.duracion;
  }
  return Math.round(minutos / 60);
}

export function horasDelGrupo(users, movies, anio = null) {
  return users.reduce((s, u) => s + horasDeCine(u.id, movies, anio), 0);
}

/** Resumen del perfil de una persona. */
export function perfil(userId, users, movies) {
  const vistas = movies.filter((m) => vio(m, userId));
  const notas = movies.map((m) => ({ movie: m, r: m.ratings?.find((x) => x.usuario_id === userId) })).filter((x) => x.r);
  const promedioNotas = notas.length ? notas.reduce((s, x) => s + x.r.rating, 0) / notas.length : null;
  const favoritas = notas
    .filter((x) => x.r.rating === 5)
    .sort((a, b) => Date.parse(b.r.created_at || 0) - Date.parse(a.r.created_at || 0))
    .map((x) => x.movie);
  const conteo = {};
  vistas.forEach((m) => generosDe(m).forEach((g) => (conteo[g] = (conteo[g] || 0) + 1)));
  const generos = Object.entries(conteo)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([genero, cantidad]) => ({ genero, cantidad }));
  return {
    vistas: vistas.length,
    puntuadas: notas.length,
    promedio: promedioNotas,
    horas: horasDeCine(userId, movies),
    subidas: movies.filter((m) => m.agregado_por === userId).length,
    favoritas,
    generos,
  };
}

/** Películas que a "otro" le encantaron (4-5) y "yo" no vi. */
export function leEncantaronYNoViste(otroId, yoId, movies) {
  return movies
    .filter((m) => !vio(m, yoId) && (ratingDe(m, otroId) ?? 0) >= 4)
    .sort((a, b) => ratingDe(b, otroId) - ratingDe(a, otroId) || promedio(b) - promedio(a));
}

/**
 * Diario: lo que vio alguien, ordenado por fecha (más reciente primero).
 * Las vistas anteriores a que se registraran fechas quedan en "sinFecha".
 */
export function diario(userId, movies) {
  const conFecha = [];
  const sinFecha = [];
  for (const m of movies) {
    if (!vio(m, userId)) continue;
    const entrada = { movie: m, rating: ratingDe(m, userId), fecha: fechaVista(m, userId) };
    (entrada.fecha ? conFecha : sinFecha).push(entrada);
  }
  conFecha.sort((a, b) => Date.parse(b.fecha) - Date.parse(a.fecha));
  sinFecha.sort((a, b) => a.movie.titulo.localeCompare(b.movie.titulo));
  return { conFecha, sinFecha };
}

// --- Sagas ---

/** Películas de la misma saga, en orden (el cargado a mano; si falta, por año). */
export function peliculasDeSaga(movie, movies) {
  if (!movie?.saga_id) return [];
  return movies
    .filter((m) => m.saga_id === movie.saga_id)
    .sort((a, b) => (a.saga_orden ?? 999) - (b.saga_orden ?? 999) || (a.anio || 0) - (b.anio || 0));
}

// "A Nightmare on Elm Street Collection" → "anightmareonelmstreet"
export function claveSaga(nombre) {
  return normalizarNombre((nombre || "").replace(/\s*[-–]?\s*(collection|colecci[oó]n|saga|trilog[iy]a?)\s*$/i, ""));
}

// --- Cara a cara ---

/**
 * Comparación entre dos personas del grupo.
 * Usa sólo las películas que los dos puntuaron para coincidencias, desacuerdos y exigencia.
 */
export function caraACara(yoId, otroId, movies) {
  const ambas = [];
  for (const m of movies) {
    const a = ratingDe(m, yoId);
    const b = ratingDe(m, otroId);
    if (a && b) ambas.push({ movie: m, yo: a, otro: b, dif: Math.abs(a - b) });
  }
  const prom = (k) => (ambas.length ? ambas.reduce((s, x) => s + x[k], 0) / ambas.length : null);
  const vistasPor = (id) => movies.filter((m) => vio(m, id));
  const vistasYo = vistasPor(yoId);
  const vistasOtro = vistasPor(otroId);
  const idsOtro = new Set(vistasOtro.map((m) => m.id));
  const juntas = vistasYo.filter((m) => idsOtro.has(m.id)).length;

  return {
    enComun: ambas.length,
    vistasAmbos: juntas,
    afinidad: afinidad(movies, yoId, otroId),
    promedioYo: prom("yo"),
    promedioOtro: prom("otro"),
    // Mismas estrellas, de las mejor puntuadas a las peores
    coincidencias: ambas
      .filter((x) => x.dif === 0)
      .sort((a, b) => b.yo - a.yo || promedio(b.movie) - promedio(a.movie)),
    // Diferencias de 2 estrellas o más, de la mayor a la menor
    desacuerdos: ambas.filter((x) => x.dif >= 2).sort((a, b) => b.dif - a.dif || b.yo + b.otro - (a.yo + a.otro)),
    // Lo que a uno le encantó y el otro no vio
    paraVos: leEncantaronYNoViste(otroId, yoId, movies),
    paraElOtro: leEncantaronYNoViste(yoId, otroId, movies),
  };
}

// --- Próximos estrenos ---

/**
 * Directores que más le gustan al grupo: promedio de todas las puntuaciones
 * de sus películas cargadas. Cuentan con 3 votos o más y promedio de 3 o más.
 * Devuelve [{ nombre, promedio, votos, mejor }] (mejor = su película mejor puntuada).
 */
export function directoresFavoritos(movies, cantidad = 8) {
  const grupos = new Map();
  for (const m of movies) {
    const clave = normalizarNombre(m.director);
    if (!clave || clave === "desconocido") continue;
    const votos = m.ratings?.map((r) => r.rating) || [];
    const g = grupos.get(clave) || { nombre: m.director, suma: 0, votos: 0, mejor: null };
    g.suma += votos.reduce((s, x) => s + x, 0);
    g.votos += votos.length;
    if (votos.length && (!g.mejor || promedio(m) > promedio(g.mejor))) g.mejor = m;
    grupos.set(clave, g);
  }
  return [...grupos.values()]
    .filter((g) => g.votos >= 3)
    .map((g) => ({ nombre: g.nombre, promedio: g.suma / g.votos, votos: g.votos, mejor: g.mejor }))
    .filter((g) => g.promedio >= 3)
    .sort((a, b) => b.promedio - a.promedio || b.votos - a.votos)
    .slice(0, cantidad);
}
