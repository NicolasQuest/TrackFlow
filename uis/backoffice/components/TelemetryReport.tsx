import type { ReactNode } from "react";
import Card from "@/components/Card";
import { formatNumber, formatPercent } from "@/lib/format";
import type { TelemetryReportData } from "@/lib/models";

/** Propiedades de la tabla de una métrica. */
type MetricCardProps = {
  /** Nombre de la métrica. */
  title: string;
  /** Pregunta operativa que responde. */
  question: string;
  /** Cabeceras de la tabla; la primera columna se alinea a la izquierda. */
  headers: string[];
  /** Filas ya formateadas, en el mismo orden que las cabeceras. */
  rows: ReactNode[][];
};

/**
 * Tarjeta con una métrica: título, pregunta que responde y tabla.
 * Sin filas, muestra un aviso de que no hay datos en el periodo.
 */
function MetricCard({ title, question, headers, rows }: MetricCardProps) {
  return (
    <Card>
      <h2 className="font-serif text-2xl text-ink">{title}</h2>
      <p className="mt-1 text-sm text-ink/70">{question}</p>
      {rows.length === 0 ? (
        <p className="mt-4 text-sm text-ink/70">Sin datos en este periodo.</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm text-ink">
            <thead>
              <tr className="border-b border-ink/10 text-ink/70">
                {headers.map((header, i) => (
                  <th key={header} scope="col" className={`py-2 font-medium ${i ? "pl-4 text-right" : ""}`}>
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i} className="border-b border-ink/5 last:border-0">
                  {row.map((cell, j) => (
                    <td key={j} className={`py-2 ${j ? "pl-4 text-right" : ""}`}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

/** Fecha y hora ISO en formato corto español, en UTC. */
function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("es-ES", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(iso));
}

/**
 * Informe técnico de telemetría: periodo y una tabla por métrica.
 *
 * Es un componente de presentación: solo recibe el informe por props.
 * `report` es `null` si la petición falló.
 */
export default function TelemetryReport({ report }: { report: TelemetryReportData | null }) {
  if (!report) {
    return (
      <Card>
        <p role="alert" className="text-sm text-ink/70">
          No se pudo cargar el informe. Inténtalo de nuevo más tarde.
        </p>
      </Card>
    );
  }

  const { period, metrics } = report;
  const maxCount = Math.max(1, ...metrics.eventsPerDay.map((row) => row.count));

  return (
    <>
      <p className="text-sm text-ink/70">
        Periodo (UTC): desde {formatDateTime(period.from)} hasta {formatDateTime(period.to)}
      </p>

      <div className="grid gap-4 xl:grid-cols-2">
        <MetricCard
          title="Eventos por día"
          question="¿Cuánta actividad registra el sistema cada día?"
          headers={["Día", "Volumen", "Eventos"]}
          rows={metrics.eventsPerDay.map((row) => [
            row.date,
            <span key="bar" aria-hidden="true" className="ml-auto block h-2 w-40 rounded-full bg-ink/5">
              <span className="block h-2 rounded-full bg-accent" style={{ width: `${(row.count / maxCount) * 100}%` }} />
            </span>,
            formatNumber(row.count),
          ])}
        />
        <MetricCard
          title="Tasa de error por tipo"
          question="¿Qué errores pesan más cada día?"
          headers={["Día", "Tipo", "Errores", "Total", "Tasa"]}
          rows={metrics.errorRateByType.map((row) => [
            row.date,
            row.eventType,
            formatNumber(row.errors),
            formatNumber(row.total),
            formatPercent(row.errorRate * 100),
          ])}
        />
        <MetricCard
          title="Fallos de inicio de sesión"
          question="¿Qué parte de los intentos de acceso falla?"
          headers={["Día", "Fallidos", "Intentos", "Tasa"]}
          rows={metrics.authFailureRate.map((row) => [
            row.date,
            formatNumber(row.failed),
            formatNumber(row.attempts),
            formatPercent(row.failureRate * 100),
          ])}
        />
        <MetricCard
          title="Carga de página"
          question="¿Cómo de rápido responde el backoffice? (ms; CLS sin unidad)"
          headers={["Día", "Métrica", "Media", "Muestras"]}
          rows={metrics.pageLoadByMetric.map((row) => [
            row.date,
            row.metric,
            row.metric === "CLS" ? row.avgValue.toFixed(3) : `${formatNumber(row.avgValue)} ms`,
            formatNumber(row.samples),
          ])}
        />
      </div>
    </>
  );
}
