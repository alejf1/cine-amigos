import { useCallback, useEffect, useState } from "react";

// Tema de la app: "claro", "oscuro" o "auto" (sigue al celular o la computadora).
// Se guarda en este dispositivo. El script en index.html lo aplica antes de
// dibujar la página, para que no haya un destello blanco al abrirla en oscuro.

const CLAVE = "tema";
const COLOR_BARRA = { claro: "#ffffff", oscuro: "#161b22" };

function leerPreferencia() {
  try {
    const v = localStorage.getItem(CLAVE);
    return v === "claro" || v === "oscuro" ? v : "auto";
  } catch {
    return "auto";
  }
}

const sistemaOscuro = () => window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;

function aplicar(preferencia) {
  const oscuro = preferencia === "oscuro" || (preferencia === "auto" && sistemaOscuro());
  document.documentElement.classList.toggle("dark", oscuro);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", oscuro ? COLOR_BARRA.oscuro : COLOR_BARRA.claro);
  return oscuro;
}

export function useTheme() {
  const [preferencia, setPreferencia] = useState(leerPreferencia);
  const [oscuro, setOscuro] = useState(() => document.documentElement.classList.contains("dark"));

  useEffect(() => {
    setOscuro(aplicar(preferencia));
    if (preferencia !== "auto") return;
    // En automático, seguir los cambios del sistema (por ejemplo, al anochecer)
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    const onChange = () => setOscuro(aplicar("auto"));
    mq?.addEventListener?.("change", onChange);
    return () => mq?.removeEventListener?.("change", onChange);
  }, [preferencia]);

  const elegir = useCallback((valor) => {
    try {
      localStorage.setItem(CLAVE, valor);
    } catch {
      /* modo privado: se aplica igual, sin guardar */
    }
    setPreferencia(valor);
  }, []);

  return { preferencia, oscuro, elegir };
}
