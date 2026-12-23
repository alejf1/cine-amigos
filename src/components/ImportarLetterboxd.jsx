import { useRef, useState } from "react";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { XMarkIcon, ArrowUpTrayIcon, CheckIcon, ChevronDownIcon } from "@heroicons/react/24/outline";
import { supabase } from "../supabaseClient";
import { leerArchivos, juntar, fechaISO } from "../lib/letterboxd";
import { buscarCargada, identificarPorTitulo, armarPelicula } from "../lib/tmdb";
import { vio, ratingDe, quiereVer } from "../lib/stats";

const EN_PARALELO = 4;
const pl = (n, una, varias) => `${n} ${n === 1 ? una : varias}`;

async function enParalelo(lista, n, fn, onAvance) {
  const cola = [...lista];
  let hechas = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, cola.length) }, async () => {
      while (cola.length) {
        const x = cola.shift();
        await fn(x);
        onAvance?.(++hechas);
      }
    }),
  );
}

function Opcion({ marcada, onChange, titulo, detalle, deshabilitada }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={marcada}
      disabled={deshabilitada}
      onClick={() => onChange(!marcada)}
      className="w-full min-h-[56px] flex items-start gap-3 rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-left disabled:opacity-50"
    >
      <span
        className={`mt-0.5 w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 ${
          marcada ? "bg-blue-600 border-blue-600 text-white" : "border-gray-300"
        }`}
      >
        {marcada && <CheckIcon className="w-3.5 h-3.5" />}
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold">{titulo}</span>
        {detalle && <span className="block text-xs text-gray-600">{detalle}</span>}
      </span>
    </button>
  );
}

function Barra({ hechas, total, texto }) {
  return (
    <div role="status">
      <p className="text-sm text-gray-700">
        {texto} {hechas} de {total}
      </p>
      <div className="mt-2 h-2 rounded-full bg-gray-100 overflow-hidden">
        <div className="h-full bg-blue-600 transition-all" style={{ width: `${total ? (hechas / total) * 100 : 0}%` }} />
      </div>
    </div>
  );
}

/** Importar desde Letterboxd: lo visto, las puntuaciones y la watchlist. */
export default function ImportarLetterboxd({ open, onClose, movies, currentUser, addMovie, onTerminado }) {
  const [paso, setPaso] = useState("inicio"); // inicio | analizando | resumen | importando | listo
  const [error, setError] = useState("");
  const [avance, setAvance] = useState({ hechas: 0, total: 0, texto: "" });
  const [plan, setPlan] = useState(null);
  const [op, setOp] = useState({ vistas: true, reemplazar: false, quiero: true, nuevas: false });
  const [resultado, setResultado] = useState(null);
  const [verFaltantes, setVerFaltantes] = useState(false);
  const input = useRef(null);
  const uid = currentUser?.id;

  function reiniciar() {
    setPaso("inicio");
    setError("");
    setPlan(null);
    setResultado(null);
    setOp({ vistas: true, reemplazar: false, quiero: true, nuevas: false });
  }

  async function analizar(archivos) {
    setError("");
    setPaso("analizando");
    try {
      const datos = await leerArchivos(archivos);
      const entradas = juntar(datos);
      if (!entradas.length) {
        setError("No encontramos películas en ese archivo. Tiene que ser el .zip que exporta Letterboxd (o sus archivos .csv).");
        setPaso("inicio");
        return;
      }
      const enApp = [];
      const sinBuscar = [];
      for (const e of entradas) {
        const m = buscarCargada(movies, { titulo: e.nombre, tituloOriginal: e.nombre, anio: e.anio });
        if (m) enApp.push({ e, m });
        else sinBuscar.push(e);
      }
      // Las que no aparecen por el nombre: se buscan en TMDB, por si en la app están con otro título
      const nuevas = [];
      const noEncontradas = [];
      setAvance({ hechas: 0, total: sinBuscar.length, texto: "Buscando las que no reconocimos por el nombre…" });
      await enParalelo(
        sinBuscar,
        EN_PARALELO,
        async (e) => {
          const t = await identificarPorTitulo(e.nombre, e.anio).catch(() => null);
          if (!t) return noEncontradas.push(e);
          const m =
            movies.find((x) => x.tmdb_id === t.id) ||
            buscarCargada(movies, { titulo: t.titulo, tituloOriginal: t.tituloOriginal, anio: t.anio });
          if (m) enApp.push({ e, m });
          else nuevas.push({ e, tmdbId: t.id });
        },
        (h) => setAvance((a) => ({ ...a, hechas: h })),
      );
      setPlan({
        total: entradas.length,
        marcar: enApp.filter(({ e, m }) => e.vista && !vio(m, uid)),
        puntuar: enApp.filter(({ e, m }) => e.rating && !ratingDe(m, uid)),
        distintas: enApp.filter(({ e, m }) => e.rating && ratingDe(m, uid) && ratingDe(m, uid) !== e.rating),
        quiero: enApp.filter(({ e, m }) => e.watchlist && !vio(m, uid) && !quiereVer(m, uid)),
        yaEstaba: enApp.filter(({ e, m }) => (!e.vista || vio(m, uid)) && (!e.rating || ratingDe(m, uid) === e.rating) && (!e.watchlist || quiereVer(m, uid))).length,
        nuevas,
        noEncontradas,
      });
      setPaso("resumen");
    } catch (err) {
      console.error(err);
      setError("No pudimos leer el archivo. Probá de nuevo con el .zip que descarga Letterboxd.");
      setPaso("inicio");
    }
  }

  async function importar() {
    setPaso("importando");
    const r = { vistas: 0, puntuaciones: 0, quiero: 0, agregadas: 0, fallidas: [] };
    try {
      // 1) Vistas
      if (op.vistas && plan.marcar.length) {
        setAvance({ hechas: 0, total: 1, texto: "Marcando como vistas…" });
        const filas = plan.marcar.map(({ e, m }) => ({ usuario_id: uid, pelicula_id: m.id, estado: "vista", created_at: fechaISO(e.fecha) }));
        const { error } = await supabase.from("vistas").upsert(filas, { onConflict: "usuario_id,pelicula_id" });
        if (error) throw error;
        r.vistas = filas.length;
      }
      // 2) Puntuaciones (con su fecha original: así no se avisa a nadie de cada una)
      const aPuntuar = op.vistas ? [...plan.puntuar, ...(op.reemplazar ? plan.distintas : [])] : [];
      if (aPuntuar.length) {
        setAvance({ hechas: 0, total: 1, texto: "Guardando puntuaciones…" });
        const filas = aPuntuar.map(({ e, m }) => ({
          usuario_id: uid,
          pelicula_id: m.id,
          rating: e.rating,
          created_at: fechaISO(e.fechaRating || e.fecha),
        }));
        const { error } = await supabase.from("ratings").upsert(filas, { onConflict: "usuario_id,pelicula_id" });
        if (error) throw error;
        r.puntuaciones = filas.length;
      }
      // 3) Watchlist → Quiero verla
      if (op.quiero && plan.quiero.length) {
        const filas = plan.quiero.map(({ m }) => ({ usuario_id: uid, pelicula_id: m.id }));
        const { error } = await supabase.from("quiero_ver").upsert(filas, { onConflict: "usuario_id,pelicula_id", ignoreDuplicates: true });
        if (error) throw error;
        r.quiero = filas.length;
      }
      // 4) Agregar a la app las que no estaban
      const aAgregar = op.nuevas ? plan.nuevas.filter(({ e }) => e.vista || (op.quiero && e.watchlist)) : [];
      if (aAgregar.length) {
        setAvance({ hechas: 0, total: aAgregar.length, texto: "Agregando películas a la app…" });
        await enParalelo(
          aAgregar,
          2,
          async ({ e, tmdbId }) => {
            try {
              const d = await armarPelicula(tmdbId);
              const res = await addMovie({ ...d, vistaEstado: e.vista ? "vista" : "no vista" });
              const id = res?.ok ? res.id : res?.duplicate ? res.id : null;
              if (!id) throw new Error("no se agregó");
              if (res.ok) r.agregadas++;
              if (e.vista) {
                await supabase
                  .from("vistas")
                  .upsert({ usuario_id: uid, pelicula_id: id, estado: "vista", created_at: fechaISO(e.fecha) }, { onConflict: "usuario_id,pelicula_id" });
                r.vistas++;
              }
              if (e.vista && e.rating) {
                await supabase
                  .from("ratings")
                  .upsert({ usuario_id: uid, pelicula_id: id, rating: e.rating, created_at: fechaISO(e.fechaRating || e.fecha) }, { onConflict: "usuario_id,pelicula_id" });
                r.puntuaciones++;
              }
              if (!e.vista && e.watchlist) {
                await supabase.from("quiero_ver").upsert({ usuario_id: uid, pelicula_id: id }, { onConflict: "usuario_id,pelicula_id", ignoreDuplicates: true });
                r.quiero++;
              }
            } catch {
              r.fallidas.push(e);
            }
          },
          (h) => setAvance((a) => ({ ...a, hechas: h })),
        );
      }
    } catch (err) {
      console.error("Error al importar:", err);
      r.error = true;
    }
    setResultado(r);
    setPaso("listo");
    onTerminado?.();
  }

  const nuevasVistas = plan?.nuevas.filter(({ e }) => e.vista).length || 0;
  const nuevasQuiero = plan?.nuevas.filter(({ e }) => !e.vista && e.watchlist).length || 0;
  const faltantes = [...(plan?.noEncontradas || []), ...(resultado?.fallidas || [])];
  const trabajando = paso === "analizando" || paso === "importando";

  return (
    <Dialog open={open} onClose={() => !trabajando && (onClose(), reiniciar())} className="relative z-50">
      <DialogBackdrop transition className="fixed inset-0 bg-black/50 transition-opacity duration-200 data-[closed]:opacity-0" />
      <div className="fixed inset-0 flex items-end md:items-center justify-center md:p-6">
        <DialogPanel
          transition
          className="w-full md:max-w-lg max-h-[92dvh] bg-white rounded-t-2xl md:rounded-2xl shadow-xl flex flex-col overflow-hidden transition duration-200 ease-out data-[closed]:translate-y-8 data-[closed]:opacity-0"
        >
          <div className="flex items-center px-2 py-2 border-b min-h-[56px]">
            <span className="w-11" />
            <DialogTitle className="flex-1 text-center font-bold">Importar desde Letterboxd</DialogTitle>
            <button
              onClick={() => {
                onClose();
                reiniciar();
              }}
              disabled={trabajando}
              className="w-11 h-11 rounded-full flex items-center justify-center text-gray-500 hover:bg-gray-100 disabled:opacity-40"
              aria-label="Cerrar"
            >
              <XMarkIcon className="w-6 h-6" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-4">
            {paso === "inicio" && (
              <>
                <p className="text-sm text-gray-700">
                  Traé lo que ya viste, tus puntuaciones y tu watchlist de Letterboxd, sin cargarlas una por una.
                </p>
                <ol className="text-sm text-gray-700 space-y-2 list-decimal pl-5">
                  <li>
                    Entrá a{" "}
                    <a href="https://letterboxd.com/settings/data/" target="_blank" rel="noopener noreferrer" className="text-blue-700 underline font-medium">
                      letterboxd.com/settings/data
                    </a>{" "}
                    (con tu cuenta) y tocá <strong>Export your data</strong>.
                  </li>
                  <li>Se descarga un archivo <strong>.zip</strong>. No hace falta abrirlo.</li>
                  <li>Elegilo acá abajo. Antes de cambiar nada te mostramos qué se va a importar.</li>
                </ol>
                {error && <p className="text-sm text-red-700 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
                <input
                  ref={input}
                  type="file"
                  accept=".zip,.csv,application/zip,text/csv"
                  multiple
                  className="sr-only"
                  onChange={(e) => e.target.files?.length && analizar([...e.target.files])}
                  aria-label="Archivo de Letterboxd"
                />
                <button
                  onClick={() => input.current?.click()}
                  className="w-full min-h-[56px] rounded-xl border-2 border-dashed border-gray-300 text-gray-700 font-medium hover:bg-gray-50 flex items-center justify-center gap-2"
                >
                  <ArrowUpTrayIcon className="w-5 h-5" /> Elegir el archivo de Letterboxd
                </button>
              </>
            )}

            {paso === "analizando" && <Barra {...avance} texto={avance.texto || "Leyendo el archivo…"} />}

            {paso === "resumen" && plan && (
              <>
                <p className="text-sm text-gray-700">
                  Encontramos <strong>{plan.total} películas</strong> en tu Letterboxd.
                  {plan.yaEstaba > 0 && ` ${plan.yaEstaba} ya estaban al día en la app.`}
                </p>
                <div className="space-y-2">
                  <Opcion
                    marcada={op.vistas}
                    onChange={(v) => setOp({ ...op, vistas: v })}
                    deshabilitada={!plan.marcar.length && !plan.puntuar.length}
                    titulo={`Marcar ${pl(plan.marcar.length, "película", "películas")} como vistas y cargar ${pl(plan.puntuar.length, "puntuación", "puntuaciones")}`}
                    detalle="De las que ya están en la app. Las medias estrellas se redondean para arriba (3,5 → 4). Se guardan con su fecha, sin avisarle a nadie."
                  />
                  {plan.distintas.length > 0 && (
                    <Opcion
                      marcada={op.reemplazar}
                      onChange={(v) => setOp({ ...op, reemplazar: v })}
                      deshabilitada={!op.vistas}
                      titulo={`Reemplazar ${pl(plan.distintas.length, "puntuación que tenés distinta", "puntuaciones que tenés distintas")} en la app`}
                      detalle="Si no lo marcás, quedan las que ya tenías acá."
                    />
                  )}
                  <Opcion
                    marcada={op.quiero}
                    onChange={(v) => setOp({ ...op, quiero: v })}
                    deshabilitada={!plan.quiero.length && !nuevasQuiero}
                    titulo={`Sumar ${pl(plan.quiero.length, "película", "películas")} de tu watchlist a «Quiero verla»`}
                    detalle="Sólo las que todavía no viste."
                  />
                  <Opcion
                    marcada={op.nuevas}
                    onChange={(v) => setOp({ ...op, nuevas: v })}
                    deshabilitada={!plan.nuevas.length}
                    titulo={`Agregar a la app ${pl(plan.nuevas.length, "película que no está", "películas que no están")}`}
                    detalle={`${pl(nuevasVistas, "vista", "vistas")} y ${nuevasQuiero} de tu watchlist. Se suman al catálogo de todo el grupo (les llega un solo aviso agrupado).`}
                  />
                </div>
                {plan.noEncontradas.length > 0 && (
                  <p className="text-xs text-gray-600">
                    {plan.noEncontradas.length === 1
                      ? "1 no la pudimos identificar con seguridad y no se va a importar."
                      : `${plan.noEncontradas.length} no las pudimos identificar con seguridad y no se van a importar.`}
                  </p>
                )}
              </>
            )}

            {paso === "importando" && <Barra {...avance} />}

            {paso === "listo" && resultado && (
              <>
                {resultado.error ? (
                  <p className="text-sm text-red-700 bg-red-50 rounded-lg px-3 py-2">
                    Hubo un problema y la importación quedó por la mitad. Podés volver a intentar: lo que ya se cargó no se duplica.
                  </p>
                ) : (
                  <p className="text-lg font-bold">¡Listo! 🎬</p>
                )}
                <ul className="text-sm text-gray-700 space-y-1">
                  <li>✔ {pl(resultado.vistas, "marcada como vista", "marcadas como vistas")}</li>
                  <li>✔ {pl(resultado.puntuaciones, "puntuación", "puntuaciones")}</li>
                  <li>✔ {pl(resultado.quiero, "sumada", "sumadas")} a «Quiero verla»</li>
                  {op.nuevas && <li>✔ {pl(resultado.agregadas, "película nueva", "películas nuevas")} en la app</li>}
                </ul>
                {faltantes.length > 0 && (
                  <div>
                    <button
                      onClick={() => setVerFaltantes((v) => !v)}
                      className="min-h-[40px] text-sm font-medium text-blue-700 inline-flex items-center gap-1"
                    >
                      {faltantes.length} sin importar
                      <ChevronDownIcon className={`w-4 h-4 transition-transform ${verFaltantes ? "rotate-180" : ""}`} />
                    </button>
                    {verFaltantes && (
                      <ul className="mt-1 text-xs text-gray-600 space-y-0.5 max-h-48 overflow-y-auto">
                        {faltantes.map((e) => (
                          <li key={e.clave}>
                            {e.nombre} {e.anio ? `(${e.anio})` : ""}
                          </li>
                        ))}
                      </ul>
                    )}
                    <p className="text-xs text-gray-600 mt-1">Estas las podés cargar a mano desde «Agregar película».</p>
                  </div>
                )}
              </>
            )}
          </div>

          {(paso === "resumen" || paso === "listo") && (
            <div className="border-t p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex gap-2">
              {paso === "resumen" ? (
                <>
                  <button onClick={reiniciar} className="flex-1 min-h-[48px] rounded-md bg-gray-100 text-gray-800 font-medium hover:bg-gray-200">
                    Otro archivo
                  </button>
                  <button
                    onClick={importar}
                    disabled={!op.vistas && !op.quiero && !op.nuevas}
                    className="flex-1 min-h-[48px] rounded-md bg-blue-600 text-white font-semibold hover:bg-blue-700 disabled:opacity-60"
                  >
                    Importar
                  </button>
                </>
              ) : (
                <button
                  onClick={() => {
                    onClose();
                    reiniciar();
                  }}
                  className="flex-1 min-h-[48px] rounded-md bg-blue-600 text-white font-semibold hover:bg-blue-700"
                >
                  Cerrar
                </button>
              )}
            </div>
          )}
        </DialogPanel>
      </div>
    </Dialog>
  );
}
