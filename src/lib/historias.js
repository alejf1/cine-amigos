// Historias de "Mi año": qué pantallas mostrar según los datos del año.
import { promedio } from "./stats";

const mayus = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);
const plural = (n, una, varias) => `${n} ${n === 1 ? una : varias}`;

/** Arma la lista de historias a partir del resumen anual (sólo las que tienen datos). */
export function armarHistorias({ anio, r, usuario, misHoras, horasGrupo, promedioGrupo }) {
  const p = r.personal;
  const g = r.grupo;
  const h = [];
  h.push({
    id: "intro",
    fondo: ["#b91c1c", "#4c0519"],
    etiqueta: `Tu ${anio} en películas`,
    grande: usuario.nombre,
    texto: "Esto es lo que fue tu año de cine. Tocá para avanzar.",
  });
  if (p.votos > 0) {
    h.push({
      id: "votos",
      fondo: ["#1d4ed8", "#312e81"],
      etiqueta: "Este año puntuaste",
      grande: String(p.votos),
      texto: `${p.votos === 1 ? "película" : "películas"}. Son unas ${misHoras} horas de cine${
        misHoras >= 24
          ? `: ¡${(misHoras / 24).toLocaleString("es-AR", { maximumFractionDigits: 1 })} días enteros!`
          : "."
      }`,
    });
  }
  if (p.promedio) {
    const dif = promedioGrupo ? p.promedio - promedioGrupo : 0;
    h.push({
      id: "promedio",
      fondo: ["#b45309", "#7c2d12"],
      etiqueta: "Tu promedio",
      grande: `${p.promedio.toFixed(1)} ★`,
      texto: !promedioGrupo
        ? "estrellas por película."
        : Math.abs(dif) < 0.2
          ? `Justo como el grupo (${promedioGrupo.toFixed(1)}). Puntuás con el promedio.`
          : dif > 0
            ? `Ponés más estrellas que el grupo (${promedioGrupo.toFixed(1)}). Te gusta casi todo.`
            : `Ponés menos estrellas que el grupo (${promedioGrupo.toFixed(1)}). Sos de los exigentes.`,
    });
  }
  if (p.generosTop.length) {
    h.push({
      id: "genero",
      fondo: ["#7e22ce", "#3b0764"],
      etiqueta: "Tu género del año",
      grande: p.generosTop[0].genero,
      lista: p.generosTop.map((x) => ({ a: x.genero, b: plural(x.cantidad, "película", "películas") })),
    });
  }
  if (p.mesMasActivo) {
    h.push({
      id: "mes",
      fondo: ["#047857", "#134e4a"],
      etiqueta: "Tu mes más cinéfilo",
      grande: mayus(p.mesMasActivo.mes),
      texto: `${plural(p.mesMasActivo.cantidad, "película puntuada", "películas puntuadas")} en un solo mes.`,
    });
  }
  if (p.favoritas.length) {
    h.push({
      id: "favoritas",
      fondo: ["#be123c", "#581c87"],
      etiqueta: p.favoritas.length > 1 ? "Tus favoritas del año" : "Tu favorita del año",
      posters: p.favoritas.map(({ movie, rating }) => ({ movie, pie: `${rating} ★` })),
    });
  }
  if (p.peor && p.favoritas.length && p.peor.rating < p.favoritas[0].rating) {
    h.push({
      id: "peor",
      fondo: ["#334155", "#0f172a"],
      etiqueta: "Y la que menos te gustó",
      posters: [{ movie: p.peor.movie, pie: `${p.peor.rating} ★` }],
      texto: p.peor.movie.titulo,
    });
  }
  if (p.compinche) {
    h.push({
      id: "compinche",
      fondo: ["#c2410c", "#9f1239"],
      etiqueta: "Tu alma gemela cinéfila",
      grande: p.compinche.usuario.nombre,
      texto: `${p.compinche.porcentaje}% de afinidad en ${plural(p.compinche.enComun, "película", "películas")} que vieron los dos.`,
    });
  }
  if (g.votos > 0) {
    h.push({
      id: "grupo",
      fondo: ["#0369a1", "#164e63"],
      etiqueta: `El grupo en ${anio}`,
      grande: `${horasGrupo} h`,
      texto: `de cine entre todos, con ${plural(g.cargadas, "película agregada", "películas agregadas")} y ${plural(g.votos, "voto", "votos")}.`,
    });
  }
  if (g.mejor) {
    h.push({
      id: "mejor",
      fondo: ["#a16207", "#713f12"],
      etiqueta: "La mejor del año para el grupo",
      posters: [{ movie: g.mejor, pie: `${promedio(g.mejor).toFixed(1)} ★` }],
      texto: g.mejor.titulo,
    });
  }
  if (g.polemica) {
    const votos = g.polemica.movie.ratings.map((x) => x.rating);
    h.push({
      id: "polemica",
      fondo: ["#b91c1c", "#1e1b4b"],
      etiqueta: "La que más los dividió",
      posters: [{ movie: g.polemica.movie }],
      texto: `${g.polemica.movie.titulo}: votos de ${Math.min(...votos)} a ${Math.max(...votos)} estrellas.`,
    });
  }
  if (g.quienSubioMas[0]) {
    const x = g.quienSubioMas[0];
    h.push({
      id: "subio",
      fondo: ["#4338ca", "#701a75"],
      etiqueta: "Quien más películas subió",
      grande: x.usuario.id === usuario.id ? "¡Vos!" : x.usuario.nombre,
      texto: `${plural(x.cantidad, "película", "películas")} agregadas al grupo.`,
    });
  }
  h.push({
    id: "fin",
    fondo: ["#111827", "#7f1d1d"],
    etiqueta: "Eso fue tu",
    grande: String(anio),
    texto: `¡Nos vemos en el ${anio + 1}, ${usuario.nombre}!`,
  });
  return h;
}
