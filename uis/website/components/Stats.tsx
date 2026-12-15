"use client";

import { useApi } from "@/hooks/useApi";
import { fetchStats } from "@/lib/api";
import Spinner from "./Spinner";
import StatCard from "./StatCard";

/** Formateador de enteros con separador de miles (por ejemplo, "500.000"). */
const NUMBER = new Intl.NumberFormat("es-ES");

/** Formateador de porcentajes con un decimal como máximo (por ejemplo, "92,3"). */
const PERCENT = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 });

/**
 * Sección de cifras: números globales de TrackFlow (envíos, entregas a
 * tiempo, marcas y transportistas), cargados desde la API (`GET /stats`, público).
 * Su identificador `cifras` es el destino del enlace de la cabecera.
 *
 * Es un Client Component porque usa `useApi`. Muestra un indicador de carga
 * mientras llegan los datos y un aviso si la petición falla. Formatea los
 * números aquí y se los pasa ya listos a `StatCard`.
 */
export default function Stats() {
  const { data, error, isLoading } = useApi(() => fetchStats(), []);

  return (
    <section id="cifras" className="bg-background text-foreground">
      <div className="mx-auto w-full max-w-6xl px-6 py-16 md:py-24">
        <h2 className="font-serif text-3xl md:text-4xl">TrackFlow en cifras</h2>
        <div
          aria-busy={isLoading}
          className="mt-10 grid grid-cols-2 gap-6 md:grid-cols-4"
        >
          {isLoading && (
            <div className="col-span-full">
              <Spinner label="Cargando cifras" />
            </div>
          )}
          {!isLoading && error && (
            <p role="alert" className="col-span-full text-foreground/70">
              No se pudieron cargar las cifras. Inténtalo de nuevo más tarde.
            </p>
          )}
          {!isLoading && !error && data && (
            <>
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
            </>
          )}
        </div>
        {!isLoading && !error && data && (
          <p className="mt-8 text-foreground/70">
            Presentes en {NUMBER.format(data.countries)} países.
          </p>
        )}
      </div>
    </section>
  );
}
