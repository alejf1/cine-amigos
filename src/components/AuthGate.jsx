import React, { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../supabaseClient";

const LARGO_PIN = 4;
const COLORES = ["#2563eb", "#dc2626", "#15803d", "#9333ea", "#b45309", "#0f766e", "#4f46e5", "#be185d"];
const colorDe = (id) => COLORES[[...String(id)].reduce((s, c) => s + c.charCodeAt(0), 0) % COLORES.length];
const sinAnimaciones = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function leerSesion() {
  try {
    return JSON.parse(localStorage.getItem("authUser"));
  } catch {
    return null;
  }
}

// ---------- Fondo: los pósters del grupo pasando despacio ----------

function Mosaico({ posters }) {
  const columnas = useMemo(() => {
    if (!posters.length) return [];
    const n = 7;
    return Array.from({ length: n }, (_, c) => {
      const propios = posters.filter((_, i) => i % n === c);
      const lista = propios.length >= 4 ? propios : [...propios, ...posters].slice(0, 6);
      return { lista, duracion: 55 + (c % 3) * 15, sube: c % 2 === 0 };
    });
  }, [posters]);

  return (
    <div className="absolute inset-0 overflow-hidden" aria-hidden="true">
      <div
        className="absolute -inset-[30%] flex gap-3 justify-center transition-opacity duration-1000"
        style={{ transform: "rotate(-12deg)", opacity: posters.length ? 1 : 0 }}
      >
        {columnas.map((col, c) => (
          <div
            key={c}
            className="w-28 sm:w-36 shrink-0 flex flex-col gap-3 ingreso-columna"
            style={{ animationDuration: `${col.duracion}s`, animationDirection: col.sube ? "normal" : "reverse" }}
          >
            {/* Dos veces la misma tira, para que el desplazamiento no tenga cortes */}
            {[...col.lista, ...col.lista].map((src, i) => (
              <img key={i} src={src} alt="" className="w-full aspect-[2/3] object-cover rounded-lg" loading="lazy" draggable={false} />
            ))}
          </div>
        ))}
      </div>
      <div className="absolute inset-0 backdrop-blur-[2px] bg-[#05060aa6]" />
      <div
        className="absolute inset-0"
        style={{ background: "radial-gradient(ellipse 80% 60% at 50% 45%, rgba(5,6,10,0.15), rgba(5,6,10,0.92) 85%)" }}
      />
      {/* Haz del proyector */}
      <div
        className="absolute left-1/2 top-0 -translate-x-1/2 w-[140%] h-[70%] ingreso-proyector"
        style={{ background: "conic-gradient(from 160deg at 50% 0%, transparent 0deg, rgba(255,236,190,0.10) 20deg, transparent 40deg)" }}
      />
    </div>
  );
}

// ---------- Claqueta que se cierra al entrar ----------

function Claqueta() {
  return (
    <svg viewBox="0 0 64 56" className="w-16 h-14" aria-hidden="true">
      <g className="ingreso-claqueta-palo" style={{ transformOrigin: "6px 20px" }}>
        <rect x="4" y="10" width="56" height="10" rx="2" fill="#f9fafb" />
        {[0, 1, 2, 3].map((i) => (
          <path key={i} d={`M${10 + i * 13} 10 l8 0 l-6 10 l-8 0 z`} fill="#111827" />
        ))}
      </g>
      <rect x="4" y="22" width="56" height="32" rx="3" fill="#dc2626" />
      <rect x="4" y="22" width="56" height="7" fill="#f9fafb" />
      {[0, 1, 2, 3].map((i) => (
        <path key={i} d={`M${8 + i * 13} 22 l8 0 l-5 7 l-8 0 z`} fill="#111827" />
      ))}
      <rect x="11" y="35" width="26" height="3" rx="1.5" fill="#fecaca" />
      <rect x="11" y="42" width="18" height="3" rx="1.5" fill="#fecaca" />
    </svg>
  );
}

// ---------- Bienvenida y telón ----------

function Bienvenida({ usuario, dato, fase }) {
  const color = colorDe(usuario.id);
  return (
    <div className="fixed inset-0 z-[100] pointer-events-none" aria-live="polite">
      {/* Telón: se abre al final para mostrar la app */}
      {["left", "right"].map((lado) => (
        <div
          key={lado}
          className="absolute top-0 bottom-0 w-1/2"
          style={{
            [lado]: 0,
            transform: fase === "abriendo" ? `translateX(${lado === "left" ? "-102%" : "102%"})` : "none",
            transition: "transform 750ms cubic-bezier(0.7, 0, 0.3, 1)",
            background:
              "linear-gradient(180deg, rgba(0,0,0,0.3), rgba(0,0,0,0) 30%, rgba(0,0,0,0.4)), repeating-linear-gradient(90deg, #5a0e0e 0 14px, #8b1a1a 14px 26px, #701313 26px 40px)",
            boxShadow: lado === "left" ? "inset -18px 0 30px rgba(0,0,0,0.5)" : "inset 18px 0 30px rgba(0,0,0,0.5)",
          }}
        />
      ))}
      <div
        className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 text-[#fff] transition-opacity duration-300"
        style={{ opacity: fase === "abriendo" ? 0 : 1 }}
      >
        <span
          className="w-20 h-20 rounded-full flex items-center justify-center text-4xl font-extrabold shadow-2xl ring-4 ring-[#ffffff33] ingreso-pop"
          style={{ background: color }}
        >
          {usuario.nombre.charAt(0).toUpperCase()}
        </span>
        <p className="mt-5 text-3xl font-extrabold [text-shadow:0_2px_12px_rgba(0,0,0,0.6)] ingreso-sube">
          ¡Hola, {usuario.nombre}!
        </p>
        {dato && (
          <p className="mt-2 text-base text-[#f3f4f6] max-w-xs [text-shadow:0_2px_8px_rgba(0,0,0,0.6)] ingreso-sube" style={{ animationDelay: "150ms" }}>
            {dato}
          </p>
        )}
      </div>
    </div>
  );
}

/** Lo más útil para contarle al entrar: películas nuevas o una Noche de cine sin votar. */
async function datoDeBienvenida(usuario) {
  try {
    const clave = `ultimaVisita-${usuario.id}`;
    const ultima = localStorage.getItem(clave);
    const [noche, nuevas] = await Promise.all([
      supabase
        .from("noches")
        .select("id, noche_votos(usuario_id)")
        .is("cerrada_en", null)
        .order("created_at", { ascending: false })
        .limit(1),
      ultima
        ? supabase
            .from("peliculas")
            .select("id", { count: "exact", head: true })
            .gt("created_at", ultima)
            .neq("agregado_por", usuario.id)
        : Promise.resolve({ count: 0 }),
    ]);
    const abierta = noche.data?.[0];
    if (abierta && !abierta.noche_votos?.some((v) => v.usuario_id === usuario.id)) return "Tenés una Noche de cine para votar 🍿";
    if (nuevas.count > 0)
      return nuevas.count === 1 ? "Hay 1 película nueva desde tu última visita" : `Hay ${nuevas.count} películas nuevas desde tu última visita`;
    return "Qué bueno verte de nuevo";
  } catch {
    return null;
  }
}

// ---------- Pantalla de ingreso ----------

export default function AuthGate({ children }) {
  const [usuario, setUsuario] = useState(leerSesion);
  const [pin, setPin] = useState("");
  const [estado, setEstado] = useState("escribiendo"); // escribiendo | verificando | error | ok
  const [mensaje, setMensaje] = useState("");
  const [posters, setPosters] = useState([]);
  const [bienvenida, setBienvenida] = useState(null); // { dato, fase: "hola" | "abriendo" }

  // Registrar la visita (para contar "películas nuevas desde tu última visita")
  useEffect(() => {
    if (!usuario || bienvenida) return;
    try {
      localStorage.setItem(`ultimaVisita-${usuario.id}`, new Date().toISOString());
    } catch {
      /* sin almacenamiento */
    }
  }, [usuario, bienvenida]);

  // Si el perfil guardado ya no existe (lo eliminó el administrador), se vuelve a pedir el PIN
  useEffect(() => {
    if (!usuario?.id) return;
    supabase
      .from("usuarios")
      .select("id")
      .eq("id", usuario.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!error && !data) {
          localStorage.removeItem("authUser");
          setUsuario(null);
        }
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sólo al abrir la app
  }, []);

  // Pósters del grupo para el fondo
  useEffect(() => {
    if (usuario) return;
    supabase
      .from("peliculas")
      .select("poster")
      .not("poster", "is", null)
      .order("created_at", { ascending: false })
      .limit(70)
      .then(({ data }) => {
        const lista = (data || []).map((p) => p.poster).filter(Boolean);
        // Mezclados, para que no se vean siempre las mismas juntas
        for (let i = lista.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [lista[i], lista[j]] = [lista[j], lista[i]];
        }
        setPosters(lista.map((p) => p.replace("/w500/", "/w185/")));
      });
  }, [usuario]);

  const verificar = useCallback(async (valor) => {
    setEstado("verificando");
    try {
      const { data, error } = await supabase.from("usuarios").select("*").eq("pin", valor).maybeSingle();
      if (error || !data) {
        setEstado("error");
        setMensaje("PIN incorrecto. Probá de nuevo.");
        navigator.vibrate?.([60, 40, 60]);
        setTimeout(() => {
          setPin("");
          setEstado("escribiendo");
        }, 650);
        return;
      }
      setEstado("ok");
      navigator.vibrate?.(30);
      const dato = await datoDeBienvenida(data);
      localStorage.setItem("authUser", JSON.stringify(data));
      if (sinAnimaciones()) {
        setUsuario(data);
        return;
      }
      setBienvenida({ dato, fase: "hola" });
      setUsuario(data); // la app empieza a cargar detrás del telón
      setTimeout(() => setBienvenida((b) => b && { ...b, fase: "abriendo" }), 1700);
      setTimeout(() => setBienvenida(null), 2600);
    } catch (err) {
      console.error("Error al validar PIN:", err);
      setEstado("error");
      setMensaje("No pudimos validar el PIN. Revisá la conexión.");
      setTimeout(() => {
        setPin("");
        setEstado("escribiendo");
      }, 900);
    }
  }, []);

  const tocar = useCallback(
    (d) => {
      if (estado !== "escribiendo") return;
      if (pin.length >= LARGO_PIN) return;
      setMensaje("");
      const nuevo = pin + d;
      setPin(nuevo);
      if (nuevo.length === LARGO_PIN) setTimeout(() => verificar(nuevo), 120);
    },
    [estado, pin, verificar],
  );
  const borrar = useCallback(() => estado === "escribiendo" && setPin((p) => p.slice(0, -1)), [estado]);

  // Teclado físico (computadora)
  useEffect(() => {
    if (usuario) return;
    const tecla = (e) => {
      if (/^[0-9]$/.test(e.key)) tocar(e.key);
      else if (e.key === "Backspace") borrar();
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [usuario, tocar, borrar]);

  if (usuario) {
    return (
      <>
        {React.cloneElement(children, { preselectedUser: usuario })}
        {bienvenida && <Bienvenida usuario={usuario} dato={bienvenida.dato} fase={bienvenida.fase} />}
      </>
    );
  }

  const colorPunto = estado === "error" ? "#ef4444" : estado === "ok" ? "#22c55e" : "#fcd34d";

  return (
    <div className="fixed inset-0 bg-[#05060a] text-[#fff] overflow-hidden select-none">
      <Mosaico posters={posters} />

      <main className="relative h-full flex flex-col items-center justify-center px-6 py-[max(1rem,env(safe-area-inset-top))]">
        <div className="flex flex-col items-center ingreso-sube">
          <Claqueta />
          <h1 className="mt-3 text-3xl sm:text-4xl font-extrabold tracking-tight [text-shadow:0_2px_16px_rgba(0,0,0,0.7)]">
            Los pibes cinéfilos
          </h1>
          <p className="mt-1 text-sm text-[#e5e7eb]">Ingresá tu PIN para entrar a la sala</p>
        </div>

        {/* Puntos del PIN */}
        <div
          className={`mt-8 flex gap-4 ${estado === "error" ? "ingreso-tiembla" : ""}`}
          role="status"
          aria-label={`${pin.length} de ${LARGO_PIN} números ingresados`}
        >
          {Array.from({ length: LARGO_PIN }, (_, i) => {
            const lleno = i < pin.length;
            return (
              <span
                key={i}
                className={`w-4 h-4 rounded-full border-2 transition-colors duration-150 ${lleno ? "ingreso-punto" : ""}`}
                style={{ borderColor: lleno ? colorPunto : "#9ca3af", background: lleno ? colorPunto : "transparent" }}
              />
            );
          })}
        </div>
        <p className="mt-3 h-5 text-sm font-medium text-[#fca5a5]" aria-live="assertive">
          {mensaje}
        </p>

        {/* Teclado */}
        <div className="mt-4 grid grid-cols-3 gap-x-6 gap-y-3 sm:gap-x-8 sm:gap-y-4">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
            <Tecla key={d} onClick={() => tocar(d)}>
              {d}
            </Tecla>
          ))}
          <span />
          <Tecla onClick={() => tocar("0")}>0</Tecla>
          <button
            onClick={borrar}
            disabled={!pin.length || estado !== "escribiendo"}
            className="w-[4.5rem] h-[4.5rem] rounded-full flex items-center justify-center text-[#e5e7eb] text-sm font-medium disabled:opacity-0 transition-opacity active:scale-95"
            aria-label="Borrar último número"
          >
            Borrar
          </button>
        </div>
      </main>
    </div>
  );
}

function Tecla({ onClick, children }) {
  return (
    <button
      onClick={onClick}
      className="w-[4.5rem] h-[4.5rem] rounded-full bg-[#ffffff14] border border-[#ffffff26] backdrop-blur-md text-3xl font-light text-[#fff] transition active:scale-90 active:bg-[#ffffff33] hover:bg-[#ffffff22]"
    >
      {children}
    </button>
  );
}
