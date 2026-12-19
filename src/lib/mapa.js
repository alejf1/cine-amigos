// Mapa del grupo: ubica a cada integrante de modo que los que puntúan parecido
// queden cerca y los que no, lejos (escalamiento por "estrés", determinista).
import { afinidad } from "./stats";

/**
 * Devuelve { puntos: [{ usuario, x, y }] (x, y entre 0 y 1), pares: [{ a, b, porcentaje, enComun }] }.
 * Los pares sin suficientes películas en común no tiran ni empujan.
 */
export function mapaDelGrupo(users, movies) {
  const n = users.length;
  const pares = [];
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const af = afinidad(movies, users[i].id, users[j].id);
      pares.push({ i, j, a: users[i], b: users[j], ...af });
    }
  const conDato = pares.filter((p) => p.porcentaje !== null);
  if (n === 0) return { puntos: [], pares };

  // Distancia buscada: se estira el rango real de afinidades para que se note la diferencia
  const valores = conDato.map((p) => p.porcentaje);
  const max = Math.max(...valores, 0);
  const min = Math.min(...valores, 100);
  const rango = max - min || 1;
  const objetivo = new Map(conDato.map((p) => [`${p.i}-${p.j}`, 0.35 + (0.65 * (max - p.porcentaje)) / rango]));

  // Arranque en círculo (siempre igual, para que el mapa no cambie al recargar)
  let pos = users.map((_, k) => {
    const ang = (2 * Math.PI * k) / n;
    return [Math.cos(ang) * 0.5, Math.sin(ang) * 0.5];
  });

  for (let it = 0; it < 600; it++) {
    const paso = 0.1 * (1 - it / 600) + 0.01;
    const mov = pos.map(() => [0, 0]);
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        const dx = pos[j][0] - pos[i][0];
        const dy = pos[j][1] - pos[i][1];
        const d = Math.hypot(dx, dy) || 1e-6;
        const t = objetivo.get(`${i}-${j}`);
        // Con dato: resorte hacia la distancia buscada. Sin dato: sólo que no se encimen.
        const f = t !== undefined ? (d - t) / d : d < 0.3 ? (d - 0.3) / d : 0;
        mov[i][0] += f * dx;
        mov[i][1] += f * dy;
        mov[j][0] -= f * dx;
        mov[j][1] -= f * dy;
      }
    pos = pos.map(([x, y], k) => [x + paso * mov[k][0], y + paso * mov[k][1]]);
  }

  // Centrar y escalar al cuadrado 0..1 con margen
  const xs = pos.map((p) => p[0]);
  const ys = pos.map((p) => p[1]);
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2;
  const cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  const ext = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) || 1;
  const MARGEN = 0.14;
  const puntos = users.map((u, k) => ({
    usuario: u,
    x: 0.5 + ((pos[k][0] - cx) / ext) * (1 - 2 * MARGEN),
    y: 0.5 + ((pos[k][1] - cy) / ext) * (1 - 2 * MARGEN),
  }));

  return { puntos, pares };
}

/** El que en promedio está más lejos de todos (si hay datos suficientes). */
export function bichoRaro(users, pares) {
  const prom = users
    .map((u) => {
      const suyos = pares.filter((p) => p.porcentaje !== null && (p.a.id === u.id || p.b.id === u.id));
      return { usuario: u, promedio: suyos.length ? suyos.reduce((s, p) => s + p.porcentaje, 0) / suyos.length : null, n: suyos.length };
    })
    .filter((x) => x.promedio !== null && x.n >= 2)
    .sort((a, b) => a.promedio - b.promedio);
  return prom.length >= 3 ? prom[0] : null;
}
