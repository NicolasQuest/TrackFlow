import { Suspense } from "react";
import { fetchStats } from "@/lib/api";
import type { StatsResponse } from "@/lib/models";
import Spinner from "./Spinner";
import StatCard from "./StatCard";

/** Formateador de enteros con separador de miles (por ejemplo, "500.000"). */
const NUMBER = new Intl.NumberFormat("es-ES");

/** Formateador de porcentajes con un decimal como máximo (por ejemplo, "92,3"). */
const PERCENT = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 });

/**
 * Tarjetas de cifras: pide `GET /stats` a la API en el servidor.
 *
 * Es un Server Component asíncrono. Mientras llegan los datos, el `Suspense` de
 * `Stats` muestra el indicador de carga; si la petición falla, un aviso.
 * Formatea los números aquí y se los pasa ya listos a `StatCard`.
 */
async function StatsContent() {
  let data: StatsResponse;
  try {
    data = await fetchStats();
  } catch {
    return (
      <p role="alert" className="mt-10 text-foreground/70">
        No se pudieron cargar las cifras. Inténtalo de nuevo más tarde.
      </p>
    );
  }

  return (
    <>
      <div className="mt-10 grid grid-cols-2 gap-6 md:grid-cols-4">
        <StatCard
          label="Envíos gestionados"
          value={NUMBER.format(data.shipments_total)}
        />
        <StatCard
          label="Entregas a tiempo"
          value={`${PERCENT.format(data.on_time_pct)} %`}
        />
        <StatCard label="Marcas" value={NUMBER.format(data.brands)} />
        <StatCard
          label="Transportistas"
          value={NUMBER.format(data.carriers)}
        />
      </div>
      <p className="mt-8 text-foreground/70">
        Presentes en {NUMBER.format(data.countries)} países.
      </p>
    </>
  );
}

/**
 * Sección de cifras: números globales de TrackFlow (envíos, entregas a
 * tiempo, marcas y transportistas), cargados desde la API (`GET /stats`, público).
 * Su identificador `cifras` es el destino del enlace de la cabecera.
 *
 * El título se muestra al instante y las cifras llegan por streaming: el
 * `Suspense` enseña un indicador de carga hasta que `StatsContent` tiene sus datos.
 */
export default function Stats() {
  return (
    <section id="cifras" className="bg-background text-foreground">
      <div className="mx-auto w-full max-w-6xl px-6 py-16 md:py-24">
        <h2 className="font-serif text-3xl md:text-4xl">TrackFlow en cifras</h2>
        <Suspense
          fallback={
            <div className="mt-10">
              <Spinner label="Cargando cifras" />
            </div>
          }
        >
          <StatsContent />
        </Suspense>
      </div>
    </section>
  );
}
