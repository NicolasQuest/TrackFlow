import { Suspense } from "react";
import Spinner from "@/components/Spinner";
import WeeklyPerformance from "@/components/WeeklyPerformance";
import type { WeeklyReportData } from "@/lib/models";
import { fetchWeeklyReport } from "@/lib/api";
import { unstable_rethrow } from "next/navigation";

export const metadata = { title: "TrackFlow Backoffice | Desempeño semanal" };

/** Pide los KPIs en el servidor y se los pasa al componente que los pinta. */
async function WeeklyPerformanceData() {
  let weeklyReport: WeeklyReportData | null = null;

  try {
    weeklyReport = await fetchWeeklyReport();
  } catch (e) {
      unstable_rethrow(e);
      weeklyReport = null;
  }

  return <WeeklyPerformance report={weeklyReport} />;
}

/** Página de desempeño semanal por almacén y cliente. */
export default function ReportingPage() {
  return (
    <main className="flex flex-col gap-6 p-6">
      <Suspense fallback={<Spinner label="Cargando desempeño semanal" />}>
        <WeeklyPerformanceData />
      </Suspense>
    </main>
  );
}
