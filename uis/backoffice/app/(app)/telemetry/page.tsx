import { Suspense } from "react";
import { unstable_rethrow } from "next/navigation";
import Spinner from "@/components/Spinner";
import TelemetryReport from "@/components/TelemetryReport";
import { fetchTelemetryReport } from "@/lib/api";
import type { TelemetryReportData } from "@/lib/models";

export const metadata = { title: "TrackFlow Backoffice | Telemetría" };

/** Pide el informe en el servidor; `null` si la petición falla. */
async function TelemetryData() {
  let report: TelemetryReportData | null;

  try {
    report = await fetchTelemetryReport();
  } catch (e) {
    unstable_rethrow(e);
    report = null;
  }

  return <TelemetryReport report={report} />;
}

/** Página de telemetría: informe técnico del sistema. */
export default function TelemetryPage() {
  return (
    <main className="flex flex-col gap-6 p-6">
      <Suspense fallback={<Spinner label="Cargando telemetría" />}>
        <TelemetryData />
      </Suspense>
    </main>
  );
}