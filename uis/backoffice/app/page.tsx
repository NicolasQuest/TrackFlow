import KpiCard from "@/components/KpiCard";
import ShipmentsTable from "@/components/ShipmentsTable";
import WeeklyChart from "@/components/WeeklyChart";
import { KPIS, SHIPMENTS, WEEKLY_SHIPMENTS } from "@/lib/data";

/**
 * Página principal del backoffice: indicadores, gráfico semanal y últimos
 * envíos, con datos de ejemplo de `lib/data.ts`.
 */
export default function Dashboard() {
  return (
    <main className="flex flex-col gap-6 p-6">
      <section
        aria-label="Indicadores clave"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {KPIS.map((kpi) => (
          <KpiCard key={kpi.label} {...kpi} />
        ))}
      </section>

      <WeeklyChart data={WEEKLY_SHIPMENTS} />
      <ShipmentsTable shipments={SHIPMENTS} />
    </main>
  );
}
