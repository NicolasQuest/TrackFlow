import KpiCard from "@/components/KpiCard";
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
 * Es un Server Component asíncrono: pide los datos en el servidor y, mientras
 * llegan, la página muestra el `fallback` del `Suspense` que la envuelve. Si la
 * petición falla, muestra un aviso en lugar de romper la página.
 */
export default async function KpiSection({ brandId }: KpiSectionProps) {
  let data: KpisResponse;
  try {
    data = await fetchKpis(brandId);
  } catch {
    return (
      <section aria-label="Indicadores clave" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <p role="alert" className="col-span-full text-sm text-ink/70">
          No se pudieron cargar los indicadores. Inténtalo de nuevo más tarde.
        </p>
      </section>
    );
  }

  return (
    <section aria-label="Indicadores clave" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {toKpis(data).map((kpi) => (
        <KpiCard key={kpi.label} {...kpi} />
      ))}
    </section>
  );
}
