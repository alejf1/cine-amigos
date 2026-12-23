// Tarjeta para compartir una película con los votos del grupo (imagen 1080 × 1350).
import { promedio } from "./stats";

const W = 1080;
const H = 1350;
const fuente = (peso, tam) => `${peso} ${tam}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;

function cargar(url) {
  return new Promise((ok) => {
    if (!url) return ok(null);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => ok(img);
    img.onerror = () => ok(null);
    img.src = url;
  });
}

function lineas(ctx, texto, ancho, max = 3) {
  const palabras = (texto || "").split(" ");
  const out = [];
  let act = "";
  for (const p of palabras) {
    const prueba = act ? `${act} ${p}` : p;
    if (ctx.measureText(prueba).width > ancho && act) {
      out.push(act);
      act = p;
    } else act = prueba;
  }
  if (act) out.push(act);
  if (out.length > max) {
    out.length = max;
    out[max - 1] = `${out[max - 1].replace(/\s*\S*$/, "")}…`;
  }
  return out;
}

function estrellas(ctx, x, y, n, tam) {
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i < n ? "#fbbf24" : "rgba(255,255,255,0.25)";
    ctx.font = fuente(400, tam);
    ctx.fillText("★", x + i * tam * 1.05, y);
  }
}

async function dibujar(movie, userNames, conImagen) {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  const poster = conImagen ? await cargar(movie.poster) : null;

  // Fondo: el póster agrandado y desenfocado, oscurecido
  ctx.fillStyle = "#0b0d12";
  ctx.fillRect(0, 0, W, H);
  if (poster) {
    ctx.save();
    ctx.filter = "blur(40px) saturate(1.2)";
    ctx.globalAlpha = 0.55;
    ctx.drawImage(poster, -200, -200, W + 400, H + 400);
    ctx.restore();
  }
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "rgba(0,0,0,0.35)");
  g.addColorStop(1, "rgba(0,0,0,0.85)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Póster
  const pw = 400;
  const ph = 600;
  const px = 80;
  const py = 110;
  ctx.fillStyle = "rgba(255,255,255,0.1)";
  ctx.fillRect(px, py, pw, ph);
  if (poster) ctx.drawImage(poster, px, py, pw, ph);

  // Título y datos
  const tx = px + pw + 50;
  const tw = W - tx - 70;
  ctx.fillStyle = "#fff";
  ctx.textAlign = "left";
  ctx.font = fuente(800, 64);
  let y = py + 70;
  for (const l of lineas(ctx, movie.titulo, tw, 4)) {
    ctx.fillText(l, tx, y);
    y += 72;
  }
  ctx.font = fuente(500, 36);
  ctx.fillStyle = "#e5e7eb";
  const meta = [movie.anio, movie.director && movie.director !== "Desconocido" ? movie.director : null].filter(Boolean).join(" · ");
  for (const l of lineas(ctx, meta, tw, 2)) {
    ctx.fillText(l, tx, y + 10);
    y += 46;
  }

  // Promedio del grupo
  const votos = movie.ratings || [];
  y = Math.max(y + 60, py + 430);
  if (votos.length) {
    ctx.fillStyle = "#fbbf24";
    ctx.font = fuente(900, 120);
    ctx.fillText(promedio(movie).toFixed(1), tx, y + 40);
    ctx.fillStyle = "#e5e7eb";
    ctx.font = fuente(600, 34);
    ctx.fillText(`promedio del grupo · ${votos.length} ${votos.length === 1 ? "voto" : "votos"}`, tx, y + 95);
  } else {
    ctx.fillStyle = "#e5e7eb";
    ctx.font = fuente(600, 38);
    ctx.fillText("Todavía nadie la puntuó", tx, y + 40);
  }

  // Votos de cada uno
  const lista = [...votos].sort((a, b) => b.rating - a.rating).slice(0, 8);
  let vy = py + ph + 110;
  const col = lista.length > 4 ? 2 : 1;
  const anchoCol = (W - 160) / col;
  lista.forEach((r, i) => {
    const cx = 80 + (i % col) * anchoCol;
    const cy = vy + Math.floor(i / col) * 78;
    ctx.fillStyle = "#fff";
    ctx.font = fuente(700, 40);
    const nombre = userNames[r.usuario_id] || r.usuarios?.nombre || "Alguien";
    ctx.fillText(nombre.length > 12 ? `${nombre.slice(0, 11)}…` : nombre, cx, cy);
    estrellas(ctx, cx + (col === 2 ? 230 : 300), cy, r.rating, 40);
  });

  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.font = fuente(700, 34);
  ctx.textAlign = "center";
  ctx.fillText("🎬 Los pibes cinéfilos", W / 2, H - 60);

  return new Promise((ok, mal) => {
    try {
      c.toBlob((b) => (b ? ok(b) : mal(new Error("sin imagen"))), "image/png");
    } catch (e) {
      mal(e); // el póster no permite usarse en la imagen
    }
  });
}

/** Arma la imagen y la comparte (celular) o la descarga (computadora). */
export async function compartirTarjeta(movie, userNames) {
  let blob;
  try {
    blob = await dibujar(movie, userNames, true);
  } catch {
    blob = await dibujar(movie, userNames, false);
  }
  const nombre = `${(movie.titulo || "pelicula").replace(/[^\p{L}\p{N}]+/gu, "-").toLowerCase()}.png`;
  const archivo = new File([blob], nombre, { type: "image/png" });
  if (navigator.canShare?.({ files: [archivo] })) {
    try {
      await navigator.share({ files: [archivo], title: movie.titulo });
      return "compartida";
    } catch (e) {
      if (e?.name === "AbortError") return "cancelada";
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return "descargada";
}
