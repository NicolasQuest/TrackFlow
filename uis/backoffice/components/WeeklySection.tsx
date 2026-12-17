import { unstable_rethrow } from "next/navigation";
import Card from "@/components/Card";
import WeeklyChart from "@/components/WeeklyChart";
import { fetchWeekly } from "@/lib/api";
import { formatWeekday } from "@/lib/format";
import type { WeeklyPoint } from "@/lib/models";

/**
 * Gráfico semanal con datos reales de la API.
 *
 * Es un Server Component asíncrono: pide los datos en el servidor y traduce las
 * fechas ISO a días abreviados ("Lun", "Mar"...). Mientras llegan, la página
 * muestra el `fallback` del `Suspense` que lo envuelve; si falla, un aviso
 * dentro de la misma tarjeta.
 */
export default async function WeeklySection() {
  let weekly: WeeklyPoint[];
  try {
    weekly = await fetchWeekly();
  } catch (e) {
    unstable_rethrow(e);
    return (
      <Card>
        <h2 className="font-serif text-2xl text-ink">Envíos de la semana</h2>
        <p role="alert" className="mt-4 text-sm text-ink/70">
          No se pudo cargar el gráfico. Inténtalo de nuevo más tarde.
        </p>
      </Card>
    );
  }

  const points = weekly.map((point) => ({
    day: formatWeekday(point.day),
    total: point.total,
  }));

  return <WeeklyChart data={points} />;
}
