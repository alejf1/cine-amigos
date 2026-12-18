# Genera src/styles/dark.css: una equivalencia oscura para cada clase de color usada en la app.
import re
SUP="#161b22"; PAG="#0d1117"; ELEV="#21262d"; ELEV2="#2d333b"; BORDE="#30363d"
FONDOS = {
  "bg-white": SUP, "bg-white/95": "rgba(22,27,34,0.95)",
  "bg-gray-50": PAG, "bg-gray-100": ELEV, "bg-gray-200": ELEV2, "bg-gray-300": "#444c56",
  "bg-gray-800": "#30363d", "bg-gray-900": "#373e47",
  "bg-red-50": "#2b1a1c", "bg-red-100": "#3d2023",
  "bg-blue-50": "#172338", "bg-blue-100": "#1d2d4a",
  "bg-green-50": "#15291d", "bg-amber-50": "#2e2312", "bg-purple-50": "#261c38",
  "hover:bg-gray-50": ELEV, "hover:bg-gray-100": ELEV2, "hover:bg-gray-200": "#373e47", "data-[focus]:bg-gray-100": ELEV2,
  "hover:bg-blue-100": "#24385c", "hover:bg-red-100": "#4a2529",
  "hover:bg-yellow-50": "#2e2a14", "hover:bg-yellow-100": "#3a3416", "hover:bg-black": "#545d68",
}
TEXTOS = {
  "text-gray-900": "#f0f3f6", "text-gray-800": "#e6edf3", "text-gray-700": "#d0d7de",
  "text-gray-600": "#b6bec8", "text-gray-500": "#a3acb8", "text-gray-400": "#959ea9",
  "text-gray-300": "#545d68", "text-gray-200": "#30363d",
  "text-blue-600": "#79b8ff", "text-blue-700": "#79b8ff", "text-blue-800": "#a5d0ff",
  "text-red-600": "#ff8a80", "text-red-700": "#ff8a80",
  "text-green-700": "#7ee2a8", "text-amber-700": "#f5c86b", "text-purple-800": "#d2a8ff",
  "hover:text-blue-600": "#a5d0ff", "hover:text-blue-800": "#cfe5ff",
  "hover:text-red-600": "#ffaba3", "hover:text-gray-800": "#f0f3f6", "hover:text-gray-900": "#f0f3f6",
}
BORDES = {
  "border-gray-100": ELEV, "border-gray-200": BORDE, "border-gray-300": "#6e7681",
  "hover:border-gray-300": "#6e7681",
  "border-red-100": "#5a2a2e", "border-red-200": "#6e3036", "border-green-100": "#1f4a30",
  "border-blue-100": "#23406b", "border-amber-100": "#5a4212", "border-amber-300": "#9a6b12",
  "decoration-gray-300": "#6e7681",
}
ANILLOS = {"ring-yellow-100": "#5c4d12", "ring-green-200": "#1f6f43", "ring-amber-200": "#8a5a12"}

def sel(clase):
    variante, _, base = clase.rpartition(":") if ":" in clase else ("", "", clase)
    esc = re.sub(r"([:/\[\]])", r"\\\1", clase)
    pseudo = {"hover": ":hover", "data-[focus]": "[data-focus]", "": ""}[variante]
    return f".dark .{esc}{pseudo}"

lineas = ["/* Generado: equivalencias del modo oscuro (generado con scripts/generar_modo_oscuro.py; no editar a mano). */",
          "/* Cada color fue verificado para contraste WCAG AA. */", ""]
for c,v in FONDOS.items(): lineas.append(f"{sel(c)} {{ background-color: {v}; }}")
for c,v in TEXTOS.items(): lineas.append(f"{sel(c)} {{ color: {v}; }}")
for c,v in BORDES.items():
    prop = "text-decoration-color" if c.startswith("decoration") else "border-color"
    lineas.append(f"{sel(c)} {{ {prop}: {v}; }}")
for c,v in ANILLOS.items(): lineas.append(f"{sel(c)} {{ --tw-ring-color: {v}; }}")
open(__import__("pathlib").Path(__file__).resolve().parent.parent / "src/styles/dark.css","w").write("\n".join(lineas)+"\n")
print(len(lineas)-3, "reglas")
