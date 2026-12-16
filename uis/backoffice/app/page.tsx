import KpiSection from "@/components/KpiSection";
import ShipmentsSection from "@/components/ShipmentsSection";
import WeeklySection from "@/components/WeeklySection";

/**
 * Página principal del backoffice: indicadores, gráfico semanal y últimos
 * envíos, todos con datos reales de la API.
 */
export default function Dashboard() {
  return (
    <main className="flex flex-col gap-6 p-6">
      {/* Marca fija hasta que exista un selector de marca. */}
      <KpiSection brandId={1} />
      <WeeklySection brandId={1} />
      <ShipmentsSection brandId={1} />
    </main>
  );
}
