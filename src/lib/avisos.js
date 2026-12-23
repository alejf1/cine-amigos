// Notificaciones: tipos, agrupado y textos.

/** Tipos de aviso que cada uno puede apagar (clave = la que usa la base en usuarios.avisos_off). */
export const TIPOS_AVISO = [
  { clave: "peliculas", titulo: "Películas nuevas", detalle: "Cuando alguien agrega una película." },
  { clave: "comentarios", titulo: "Comentarios", detalle: "En películas que subiste, viste o comentaste." },
  { clave: "reacciones", titulo: "Reacciones", detalle: "Cuando reaccionan a un comentario tuyo." },
  { clave: "puntuaciones", titulo: "Puntuaciones", detalle: "Cuando puntúan una película que subiste vos." },
  { clave: "noches", titulo: "Noche de cine", detalle: "Cuando se arma una votación y cuando se cierra." },
  { clave: "recomendaciones", titulo: "Recomendaciones", detalle: "Cuando te recomiendan una película y cuando ven una que recomendaste." },
  { clave: "plataformas", titulo: "Llegó a tus plataformas", detalle: "Cuando algo de tu Quiero verla aparece en una de tus plataformas o gratis." },
];

const DIA = 24 * 60 * 60 * 1000;
const inicioDelDia = (d) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x.getTime();
};

/** "hace 5 min", "hace 3 h", "ayer", "lun", "12 dic" */
export function haceCuanto(fecha, ahora = Date.now()) {
  const t = new Date(fecha).getTime();
  const seg = Math.max(0, (ahora - t) / 1000);
  if (seg < 60) return "recién";
  if (seg < 3600) return `hace ${Math.floor(seg / 60)} min`;
  const hoy = inicioDelDia(ahora);
  if (t >= hoy) return `hace ${Math.floor(seg / 3600)} h`;
  if (t >= hoy - DIA) return "ayer";
  if (t >= hoy - 6 * DIA) return new Date(t).toLocaleDateString("es-AR", { weekday: "short" }).replace(".", "");
  return new Date(t).toLocaleDateString("es-AR", { day: "numeric", month: "short" }).replace(".", "");
}

/** Sección de la lista: Hoy, Ayer, Esta semana o Antes */
export function seccionDe(fecha, ahora = Date.now()) {
  const t = new Date(fecha).getTime();
  const hoy = inicioDelDia(ahora);
  if (t >= hoy) return "Hoy";
  if (t >= hoy - DIA) return "Ayer";
  if (t >= hoy - 6 * DIA) return "Esta semana";
  return "Antes";
}

// Qué avisos se juntan en uno solo (dentro del mismo día)
function claveGrupo(n) {
  const dia = inicioDelDia(n.created_at);
  switch (n.tipo) {
    case "agrego_pelicula":
      return `${n.tipo}|${n.origin_usuario_id}|${dia}`;
    case "puntuo_tu_pelicula":
    case "comentario":
      return `${n.tipo}|${n.pelicula_id}|${dia}`;
    case "reaccion":
      return `${n.tipo}|${n.datos?.comentario_id}|${dia}`;
    default:
      return `solo|${n.id}`;
  }
}

/**
 * Agrupa los avisos (ya ordenados del más nuevo al más viejo).
 * Devuelve [{ clave, tipo, items, fecha, seccion }].
 */
export function agrupar(notificaciones, ahora = Date.now()) {
  const grupos = new Map();
  for (const n of notificaciones) {
    const k = claveGrupo(n);
    if (!grupos.has(k)) grupos.set(k, { clave: k, tipo: n.tipo, items: [], fecha: n.created_at, seccion: seccionDe(n.created_at, ahora) });
    grupos.get(k).items.push(n);
  }
  return [...grupos.values()];
}

/** "Emi", "Emi y Fer", "Emi, Fer y Leo", "Emi, Fer y 2 más" */
export function listaNombres(nombres) {
  const u = [...new Set(nombres)];
  if (u.length <= 1) return u[0] || "Alguien";
  if (u.length === 2) return `${u[0]} y ${u[1]}`;
  if (u.length === 3) return `${u[0]}, ${u[1]} y ${u[2]}`;
  return `${u[0]}, ${u[1]} y ${u.length - 2} más`;
}

/** Título de la película entre comillas simples del mensaje guardado (por si ya no está cargada) */
export function tituloDelMensaje(mensaje) {
  const m = /'(.+)'/.exec(mensaje || "");
  return m ? m[1] : null;
}
