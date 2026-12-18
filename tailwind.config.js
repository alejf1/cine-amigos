import colors from "tailwindcss/colors";

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  // El modo oscuro se activa con la clase "dark" en <html> (ver src/hooks/useTheme.js)
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        // Grises secundarios un poco más oscuros para cumplir el contraste
        // mínimo de lectura (WCAG AA 4,5:1) sobre blanco y gris claro.
        gray: { ...colors.gray, 400: "#646c7a", 500: "#565f6d" },
      },
    },
  },
  plugins: [],
};
