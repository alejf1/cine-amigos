import { useEffect, useMemo, useRef, useState } from "react";
import { Dialog, DialogPanel, DialogTitle } from "@headlessui/react";
import { XMarkIcon, ShareIcon, PauseIcon } from "@heroicons/react/24/solid";
import { StarIcon } from "@heroicons/react/24/solid";

const DURACION = 6000; // ms por historia
const APP = "Los pibes cinéfilos";

// ---------- Imagen para compartir (1080 × 1920, formato historia) ----------

function partirLineas(ctx, texto, ancho) {
  const palabras = texto.split(" ");
  const lineas = [];
  let actual = "";
  for (const p of palabras) {
    const prueba = actual ? `${actual} ${p}` : p;
    if (ctx.measureText(prueba).width > ancho && actual) {
      lineas.push(actual);
      actual = p;
    } else actual = prueba;
  }
  if (actual) lineas.push(actual);
  return lineas;
}

function cargarImagen(url) {
  return new Promise((ok) => {
    if (!url) return ok(null);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => ok(img);
    img.onerror = () => ok(null);
    img.src = url;
  });
}

async function dibujar(h, anio, conPosters) {
  const W = 1080;
  const H = 1920;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  const gr = ctx.createLinearGradient(0, 0, W, H);
  gr.addColorStop(0, h.fondo[0]);
  gr.addColorStop(1, h.fondo[1]);
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  const fuente = (peso, tam) => `${peso} ${tam}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;

  let y = 360;
  ctx.font = fuente(700, 54);
  ctx.globalAlpha = 0.9;
  for (const l of partirLineas(ctx, h.etiqueta.toUpperCase(), 900)) {
    ctx.fillText(l, W / 2, y);
    y += 70;
  }
  ctx.globalAlpha = 1;
  y += 40;

  if (h.grande) {
    let tam = 190;
    ctx.font = fuente(800, tam);
    while (tam > 90 && partirLineas(ctx, h.grande, 940).length > 2) ctx.font = fuente(800, (tam -= 10));
    for (const l of partirLineas(ctx, h.grande, 940)) {
      y += tam * 0.9;
      ctx.fillText(l, W / 2, y);
    }
    y += 80;
  }

  if (h.posters?.length) {
    const imgs = conPosters ? await Promise.all(h.posters.map((x) => cargarImagen(x.movie.poster))) : [];
    const n = h.posters.length;
    const pw = n === 1 ? 520 : n === 2 ? 400 : 300;
    const ph = pw * 1.5;
    const sep = 30;
    let x = (W - (n * pw + (n - 1) * sep)) / 2;
    h.posters.forEach((pst, i) => {
      ctx.fillStyle = "rgba(255,255,255,0.15)";
      ctx.fillRect(x, y, pw, ph);
      if (imgs[i]) ctx.drawImage(imgs[i], x, y, pw, ph);
      else {
        ctx.fillStyle = "#fff";
        ctx.font = fuente(700, 40);
        partirLineas(ctx, pst.movie.titulo, pw - 40).slice(0, 4).forEach((l, k) => ctx.fillText(l, x + pw / 2, y + ph / 2 + k * 50));
      }
      if (pst.pie) {
        ctx.fillStyle = "#fff";
        ctx.font = fuente(800, 56);
        ctx.fillText(pst.pie, x + pw / 2, y + ph + 80);
      }
      x += pw + sep;
    });
    y += ph + (h.posters.some((p) => p.pie) ? 140 : 60);
  }

  ctx.fillStyle = "#fff";
  if (h.lista) {
    ctx.font = fuente(700, 60);
    h.lista.forEach((it, i) => {
      ctx.textAlign = "left";
      ctx.fillText(`${i + 1}. ${it.a}`, 120, y + 60);
      ctx.textAlign = "right";
      ctx.globalAlpha = 0.85;
      ctx.fillText(it.b, W - 120, y + 60);
      ctx.globalAlpha = 1;
      y += 100;
    });
    ctx.textAlign = "center";
  }
  if (h.texto) {
    ctx.font = fuente(500, 54);
    for (const l of partirLineas(ctx, h.texto, 900)) {
      y += 72;
      ctx.fillText(l, W / 2, y);
    }
  }

  ctx.font = fuente(700, 44);
  ctx.globalAlpha = 0.8;
  ctx.fillText(`${APP} · ${anio}`, W / 2, H - 120);
  ctx.globalAlpha = 1;
  return new Promise((ok, mal) => {
    try {
      c.toBlob((b) => (b ? ok(b) : mal(new Error("sin imagen"))), "image/png");
    } catch (e) {
      mal(e); // imagen "contaminada" por un póster sin permiso de uso
    }
  });
}

async function compartirHistoria(h, anio) {
  let blob;
  try {
    blob = await dibujar(h, anio, true);
  } catch {
    blob = await dibujar(h, anio, false);
  }
  const archivo = new File([blob], `mi-${anio}-${h.id}.png`, { type: "image/png" });
  if (navigator.canShare?.({ files: [archivo] })) {
    try {
      await navigator.share({ files: [archivo], title: `Mi ${anio} en películas` });
      return "compartida";
    } catch (e) {
      if (e?.name === "AbortError") return "cancelada";
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = archivo.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return "descargada";
}

// ---------- Visor ----------

const sinAnimaciones = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Historias a pantalla completa: tocá a la derecha para avanzar, a la izquierda para volver, mantené para pausar. */
export default function HistoriasAnio({ open, onClose, historias, anio }) {
  const [i, setI] = useState(0);
  const [pausa, setPausa] = useState(false);
  const [aviso, setAviso] = useState("");
  const apretado = useRef(0);
  const quieto = useMemo(() => (typeof window !== "undefined" ? sinAnimaciones() : false), []);
  const h = historias[i];

  useEffect(() => {
    if (open) {
      setI(0);
      setPausa(false);
      setAviso("");
    }
  }, [open]);

  const siguiente = () => (i < historias.length - 1 ? setI(i + 1) : onClose());
  const anterior = () => setI(Math.max(0, i - 1));

  useEffect(() => {
    if (!open) return;
    const tecla = (e) => {
      if (e.key === "ArrowRight") siguiente();
      if (e.key === "ArrowLeft") anterior();
      if (e.key === " ") {
        e.preventDefault();
        setPausa((v) => !v);
      }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  });

  async function compartir(e) {
    e.stopPropagation();
    setPausa(true);
    setAviso("Preparando imagen…");
    try {
      const r = await compartirHistoria(h, anio);
      setAviso(r === "descargada" ? "Imagen descargada" : r === "compartida" ? "¡Listo!" : "");
    } catch {
      setAviso("No se pudo armar la imagen");
    }
    setTimeout(() => setAviso(""), 2000);
  }

  if (!h) return null;

  return (
    <Dialog open={open} onClose={onClose} className="relative z-50">
      <div className="fixed inset-0 bg-black" aria-hidden="true" />
      <div className="fixed inset-0 flex items-center justify-center md:p-6">
        <DialogPanel
          className="relative w-full h-full md:h-[min(92vh,900px)] md:w-auto md:aspect-[9/16] md:rounded-2xl overflow-hidden text-white select-none"
          style={{ background: `linear-gradient(160deg, ${h.fondo[0]}, ${h.fondo[1]})` }}
        >
          <DialogTitle className="sr-only">Tu {anio} en películas</DialogTitle>

          {/* Progreso */}
          <div className="absolute top-0 inset-x-0 z-20 flex gap-1 px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
            {historias.map((x, k) => (
              <div key={x.id} className="h-1 flex-1 rounded-full bg-white/35 overflow-hidden">
                <div
                  key={k === i ? `activa-${i}` : x.id}
                  className="h-full bg-white"
                  style={
                    k < i || (k === i && quieto)
                      ? { width: "100%" }
                      : k > i
                        ? { width: "0%" }
                        : {
                            width: "100%",
                            transformOrigin: "left",
                            animation: `progreso-historia ${DURACION}ms linear forwards`,
                            animationPlayState: pausa ? "paused" : "running",
                          }
                  }
                  onAnimationEnd={k === i ? siguiente : undefined}
                />
              </div>
            ))}
          </div>

          <div className="absolute top-0 inset-x-0 z-20 flex items-center justify-between px-3 pt-[max(1.75rem,calc(env(safe-area-inset-top)+1rem))]">
            <span className="text-xs font-semibold opacity-90">{APP}</span>
            <div className="flex items-center gap-1">
              {pausa && <PauseIcon className="w-5 h-5" aria-label="En pausa" />}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onClose();
                }}
                className="w-11 h-11 rounded-full flex items-center justify-center hover:bg-white/10"
                aria-label="Cerrar historias"
              >
                <XMarkIcon className="w-7 h-7" />
              </button>
            </div>
          </div>

          {/* Zona de toque: izquierda vuelve, derecha avanza, mantener pausa */}
          <div
            className="absolute inset-0 z-10"
            onPointerDown={() => {
              apretado.current = Date.now();
              setPausa(true);
            }}
            onPointerUp={() => setPausa(false)}
            onPointerLeave={() => apretado.current && setPausa(false)}
            onClick={(e) => {
              const largo = Date.now() - apretado.current > 300;
              apretado.current = 0;
              if (largo) return;
              const r = e.currentTarget.getBoundingClientRect();
              if (e.clientX - r.left < r.width / 3) anterior();
              else siguiente();
            }}
            aria-hidden="true"
          />

          {/* Contenido */}
          <div
            key={h.id}
            className="relative h-full flex flex-col items-center justify-center text-center px-6 pt-20 pb-28 historia-entra"
            aria-live="polite"
          >
            <p className="text-sm sm:text-base font-bold uppercase tracking-wider text-white">{h.etiqueta}</p>
            {h.grande && (
              <p className="mt-3 font-extrabold leading-[0.95] break-words max-w-full text-6xl sm:text-7xl">{h.grande}</p>
            )}
            {h.posters && (
              <div className="mt-6 flex gap-3 justify-center w-full">
                {h.posters.map(({ movie, pie }) => (
                  <div key={movie.id} className={h.posters.length === 1 ? "w-48 sm:w-56" : "flex-1 max-w-[9rem]"}>
                    <div className="aspect-[2/3] rounded-xl overflow-hidden bg-white/15 shadow-2xl">
                      {movie.poster ? (
                        <img src={movie.poster} alt={movie.titulo} className="w-full h-full object-cover" draggable={false} />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center p-2 text-sm font-semibold">{movie.titulo}</div>
                      )}
                    </div>
                    {pie && (
                      <p className="mt-2 text-xl font-extrabold inline-flex items-center gap-1">
                        {pie.replace(" ★", "")} <StarIcon className="w-5 h-5" aria-label="estrellas" />
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
            {h.lista && (
              <ol className="mt-6 w-full max-w-xs space-y-2 text-left">
                {h.lista.map((it, k) => (
                  <li key={it.a} className="flex justify-between gap-3 text-lg">
                    <span className="font-bold">
                      {k + 1}. {it.a}
                    </span>
                    <span className="text-white">{it.b}</span>
                  </li>
                ))}
              </ol>
            )}
            {h.texto && <p className="mt-5 text-lg sm:text-xl font-medium max-w-sm">{h.texto}</p>}
          </div>

          {/* Compartir */}
          <div className="absolute bottom-0 inset-x-0 z-20 flex flex-col items-center gap-2 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            {aviso && <p className="text-sm bg-black/60 rounded-full px-3 py-1">{aviso}</p>}
            <button
              onClick={compartir}
              className="min-h-[48px] px-6 rounded-full bg-[#fff] text-[#111827] font-semibold flex items-center gap-2 shadow-lg"
            >
              <ShareIcon className="w-5 h-5" /> Compartir esta historia
            </button>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
