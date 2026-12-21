import { useEffect, useMemo, useRef, useState } from "react";
import { Dialog, DialogPanel, DialogTitle } from "@headlessui/react";

const REDOBLE = 2600; // ms con el telón cerrado y el redoble
const APERTURA = 1300; // ms que tarda en abrirse el telón

const sinAnimaciones = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Redoble de tambor y platillo sintetizados (sólo si el navegador deja reproducir sonido). */
function redobleDeTambor(duracion) {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return () => {};
    const ctx = new Ctx();
    const ruido = ctx.createBuffer(1, ctx.sampleRate * 0.06, ctx.sampleRate);
    const d = ruido.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
    const golpe = (t, vol, filtro = 900) => {
      const s = ctx.createBufferSource();
      s.buffer = ruido;
      const f = ctx.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.value = filtro;
      const g = ctx.createGain();
      g.gain.value = vol;
      s.connect(f).connect(g).connect(ctx.destination);
      s.start(t);
    };
    const t0 = ctx.currentTime + 0.05;
    const fin = duracion / 1000;
    for (let t = 0; t < fin; t += 0.045) golpe(t0 + t, 0.15 + 0.5 * (t / fin));
    // Platillo final
    const largo = ctx.createBuffer(1, ctx.sampleRate * 1.2, ctx.sampleRate);
    const l = largo.getChannelData(0);
    for (let i = 0; i < l.length; i++) l[i] = (Math.random() * 2 - 1) * (1 - i / l.length) ** 3;
    const s = ctx.createBufferSource();
    s.buffer = largo;
    const f = ctx.createBiquadFilter();
    f.type = "highpass";
    f.frequency.value = 5000;
    const g = ctx.createGain();
    g.gain.value = 0.5;
    s.connect(f).connect(g).connect(ctx.destination);
    s.start(t0 + fin);
    golpe(t0 + fin, 0.9, 120);
    return () => ctx.close().catch(() => {});
  } catch {
    return () => {};
  }
}

function Telon({ lado, abierto, rapido }) {
  return (
    <div
      className="absolute top-0 bottom-0 w-1/2 z-20"
      style={{
        [lado]: 0,
        transform: abierto ? `translateX(${lado === "left" ? "-102%" : "102%"})` : "none",
        transition: rapido ? "none" : `transform ${APERTURA}ms cubic-bezier(0.7, 0, 0.3, 1)`,
        background:
          "linear-gradient(180deg, rgba(0,0,0,0.25), rgba(0,0,0,0) 30%, rgba(0,0,0,0.35)), repeating-linear-gradient(90deg, #6b1111 0 14px, #9b1c1c 14px 26px, #7f1515 26px 40px)",
        boxShadow: lado === "left" ? "inset -18px 0 30px rgba(0,0,0,0.5)" : "inset 18px 0 30px rgba(0,0,0,0.5)",
      }}
      aria-hidden="true"
    />
  );
}

function Confeti() {
  const piezas = useMemo(
    () =>
      Array.from({ length: 42 }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 0.9,
        dur: 2.2 + Math.random() * 1.6,
        color: ["#fbbf24", "#f87171", "#60a5fa", "#34d399", "#f472b6", "#fff"][i % 6],
        giro: Math.random() * 360,
        ancho: 6 + Math.random() * 6,
      })),
    [],
  );
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none z-10" aria-hidden="true">
      {piezas.map((p, i) => (
        <span
          key={i}
          className="absolute top-0 block rounded-sm modo-cine-confeti"
          style={{
            left: `${p.left}%`,
            width: p.ancho,
            height: p.ancho * 0.45,
            background: p.color,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.dur}s`,
            transform: `rotate(${p.giro}deg)`,
          }}
        />
      ))}
    </div>
  );
}

/**
 * "Modo cine": se cierra el telón, redoble, y se abre mostrando la película ganadora.
 * Tocando la pantalla se saltea hasta el final.
 */
export default function ModoCine({ open, onClose, pelicula, votos, total, conSonido, onVerFicha }) {
  const [fase, setFase] = useState("redoble"); // redoble | abriendo | revelada
  const [cuenta, setCuenta] = useState(3);
  const quieto = useRef(false);
  const apagarSonido = useRef(() => {});

  useEffect(() => {
    if (!open) return;
    quieto.current = sinAnimaciones();
    if (quieto.current) {
      setFase("revelada");
      return;
    }
    setFase("redoble");
    setCuenta(3);
    if (conSonido) apagarSonido.current = redobleDeTambor(REDOBLE);
    navigator.vibrate?.(Array.from({ length: 24 }, (_, i) => (i % 2 ? 60 : 25)));
    const timers = [
      setTimeout(() => setCuenta(2), REDOBLE / 3),
      setTimeout(() => setCuenta(1), (2 * REDOBLE) / 3),
      setTimeout(() => {
        setFase("abriendo");
        navigator.vibrate?.(120);
      }, REDOBLE),
      setTimeout(() => setFase("revelada"), REDOBLE + APERTURA),
    ];
    return () => {
      timers.forEach(clearTimeout);
      apagarSonido.current();
      navigator.vibrate?.(0);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- arranca al abrir
  }, [open]);

  function saltear() {
    if (fase === "revelada") return;
    apagarSonido.current();
    navigator.vibrate?.(0);
    setFase("revelada");
  }

  const abierto = fase !== "redoble";
  const visible = fase === "revelada";

  return (
    <Dialog open={open} onClose={onClose} className="relative z-[60]">
      <DialogPanel className="fixed inset-0 bg-[#050507] text-[#fff] overflow-hidden select-none" onClick={saltear}>
        <DialogTitle className="sr-only">Ganadora de la Noche de cine</DialogTitle>

        {/* Escenario con el reflector */}
        <div
          className="absolute inset-0"
          style={{ background: "radial-gradient(ellipse 60% 55% at 50% 38%, rgba(255,236,190,0.28), rgba(255,236,190,0.06) 55%, transparent 75%)" }}
          aria-hidden="true"
        />
        {visible && !quieto.current && <Confeti />}

        <div className="relative z-10 h-full flex flex-col items-center justify-center px-6 text-center pb-[env(safe-area-inset-bottom)]" aria-live="polite">
          {pelicula ? (
            <div className="flex flex-col items-center" aria-hidden={!abierto}>
              <p
                className="text-xs font-bold uppercase tracking-[0.25em] text-[#fcd34d] transition-opacity duration-500"
                style={{ opacity: abierto ? 1 : 0 }}
              >
                La película de esta noche
              </p>
              <div
                className="mt-4 w-44 sm:w-56 aspect-[2/3] rounded-xl overflow-hidden bg-[#1f2937] shadow-[0_0_60px_rgba(252,211,77,0.35)] ring-2 ring-[#fcd34d]"
                style={{
                  transform: abierto ? "scale(1)" : "scale(0.7)",
                  opacity: abierto ? 1 : 0,
                  transition: quieto.current ? "none" : "transform 900ms cubic-bezier(0.2, 1.4, 0.4, 1) 300ms, opacity 500ms ease 300ms",
                }}
              >
                {pelicula.poster ? (
                  <img src={pelicula.poster} alt="" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-3 font-bold">{pelicula.titulo}</div>
                )}
              </div>
              <h2
                className="mt-5 text-3xl sm:text-4xl font-extrabold leading-tight max-w-md transition-all duration-700"
                style={{ opacity: visible ? 1 : 0, transform: visible ? "none" : "translateY(12px)" }}
              >
                {pelicula.titulo}
              </h2>
              <p className="mt-1 text-[#e5e7eb] transition-opacity duration-700" style={{ opacity: visible ? 1 : 0 }}>
                {votos} de {total} {total === 1 ? "voto" : "votos"}
              </p>
              <div
                className="mt-6 flex gap-3 transition-opacity duration-500"
                style={{ opacity: visible ? 1 : 0, pointerEvents: visible ? "auto" : "none" }}
              >
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onVerFicha(pelicula);
                  }}
                  className="min-h-[48px] px-5 rounded-full bg-[#fcd34d] text-[#111827] font-bold"
                >
                  Ver ficha
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onClose();
                  }}
                  className="min-h-[48px] px-5 rounded-full bg-[#ffffff26] text-[#fff] font-semibold"
                >
                  Cerrar
                </button>
              </div>
            </div>
          ) : (
            <p className="text-lg">No hubo votos en esta Noche de cine.</p>
          )}
        </div>

        {/* Telón */}
        <Telon lado="left" abierto={abierto} rapido={quieto.current} />
        <Telon lado="right" abierto={abierto} rapido={quieto.current} />
        <div
          className="absolute top-0 inset-x-0 h-10 z-30"
          style={{
            background:
              "radial-gradient(circle at 50% 0, #9b1c1c 18px, transparent 19px) 0 0 / 40px 40px repeat-x, linear-gradient(#5a0e0e, #7f1515)",
            borderBottom: "3px solid #d4a017",
          }}
          aria-hidden="true"
        />
        {!abierto && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center text-center px-6 pointer-events-none">
            <p className="text-2xl sm:text-3xl font-extrabold [text-shadow:0_2px_12px_rgba(0,0,0,0.7)]">
              Y la película de esta noche es…
            </p>
            <p key={cuenta} className="mt-4 text-6xl font-black text-[#fcd34d] modo-cine-cuenta [text-shadow:0_2px_12px_rgba(0,0,0,0.7)]">
              {cuenta}
            </p>
            <p className="mt-6 text-sm text-[#fff]">Tocá para saltear</p>
          </div>
        )}
      </DialogPanel>
    </Dialog>
  );
}
