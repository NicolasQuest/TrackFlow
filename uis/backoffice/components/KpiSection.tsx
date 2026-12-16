"use client";

import KpiCard from "@/components/KpiCard";
import Spinner from "@/components/Spinner";
import { useApi } from "@/hooks/useApi";
import { fetchKpis } from "@/lib/api";
import type { Kpi, KpisResponse } from "@/lib/models";

/** Propiedades de la sección de indicadores. */
type KpiSectionProps = {
  /** Marca cuyos indicadores se muestran. */
  brandId: number;
};

/**
 * Traduce la respuesta de la API a las tarjetas que muestra el panel.
 *
 * La API todavía no devuelve devoluciones ni variaciones, así que solo hay
 * tres tarjetas y sin `delta`.
 */
function toKpis(data: KpisResponse): Kpi[] {
  return [
    { label: "Envíos hoy", value: data.shipments_today, format: "number" },
    { label: "Entregas a tiempo", value: data.on_time_pct, format: "percent" },
    { label: "Incidencias abiertas", value: data.open_incidents, format: "number" },
  ];
}

/**
 * Sección de indicadores clave con datos reales de la API.
 *
 * Es un Client Component porque usa `useApi`. Muestra un indicador de carga
 * mientras llegan los datos y un aviso si la petición falla.
 */
export default function KpiSection({ brandId }: KpiSectionProps) {
  const { data, error, isLoading } = useApi(() => fetchKpis(brandId), [brandId]);

  return (
    <section
      aria-label="Indicadores clave"
      aria-busy={isLoading}
      className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
    >
      {isLoading && (
        <div className="col-span-full">
          <Spinner label="Cargando indicadores" />
        </div>
      )}
      {!isLoading && error && (
        <p role="alert" className="col-span-full text-sm text-ink/70">
          No se pudieron cargar los indicadores. Inténtalo de nuevo más tarde.
        </p>
      )}
      {!isLoading &&
        !error &&
        data &&
        toKpis(data).map((kpi) => <KpiCard key={kpi.label} {...kpi} />)}
    </section>
  );
}
