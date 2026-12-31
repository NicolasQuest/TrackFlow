import Card from "@/components/Card";
import { formatNumber, formatPercent } from "@/lib/format";
import { WeeklyReportData } from "@/lib/models";

/** Propiedades de la tarjeta de un KPI. */
type KpiBoxProps = {
  /** Nombre del KPI, tal como aparece en el diseño del pipeline. */
  title: string;
  /** Qué significa, en lenguaje de negocio. */
  description: string;
  /** Valor ya formateado. */
  value: string;
};

/** Tarjeta con un KPI: nombre, valor de la semana y qué significa. */
function KpiBox({ title, description, value }: KpiBoxProps) {
  return (
    <Card as="article">
      <h2 className="text-sm font-medium text-ink">{title}</h2>
      <p className="mt-2 font-serif text-4xl text-ink">{value}</p>
      <p className="mt-2 text-sm text-ink/70">{description}</p>
    </Card>
  );
}

/** Cabeceras de la tabla; las dos primeras columnas son texto y el resto, números. */
const HEADERS = [
  "Almacén",
  "Cliente",
  "Volumen de entrada",
  "Throughput de salida",
  "Frecuencia de quiebre de stock",
  "Tasa de discrepancia",
];

/**
 * Desempeño semanal: periodo, totales de los cuatro KPIs y detalle por almacén
 * y cliente.
 *
 * Es un componente de presentación: solo recibe los datos por props.
 */
export default function WeeklyPerformance({ report }: { report: WeeklyReportData | null })  {
  if (!report) {
    return (
      <Card>
        <p role="alert" className="text-sm text-ink/70">
          No se pudo cargar el reporte. Inténtalo de nuevo más tarde.
        </p>
      </Card>
    );  
  }
  const totalInbound = report.entries.reduce((total,entry) => 
    total + entry.inboundUnitsCount,0)

  const totalOutbound = report.entries.reduce((total,entry) => 
    total + entry.outboundOrdersCount,0) 
  
  const totalStockouts = report.entries.reduce((total,entry)=> 
    total + entry.stockoutEventsCount,0)

  const discrepancyEventsCount = report.entries.reduce((total,entry) => 
    total + entry.discrepancyEventsCount,0) 

  const discrepancyRate = totalOutbound === 0 ? 0 : discrepancyEventsCount / totalOutbound;

  const startDay = new Date(report.weekStart);
  const endDay = new Date(report.weekStart);
  endDay.setUTCDate(endDay.getUTCDate() + 6);

  /** Fecha en formato corto español, en UTC. */
  function formatDay(date: Date): string {
    return new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeZone: "UTC" }).format(date);
  }
  return (
    <>
      <p className="text-sm text-ink/70">Semana del {formatDay(startDay)} al {formatDay(endDay)}</p>

      <section aria-label="Totales de la semana" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiBox
          title="Volumen de entrada"
          value={formatNumber(totalInbound)}
          description="Unidades de mercancía recibidas en los almacenes."
        />
        <KpiBox
          title="Throughput de salida"
          value={formatNumber(totalOutbound)}
          description="Pedidos preparados y despachados."
        />
        <KpiBox
          title="Frecuencia de quiebre de stock"
          value={formatNumber(totalStockouts)}
          description="Veces que un producto cayó por debajo de su mínimo."
        />
        <KpiBox
          title="Tasa de discrepancia"
          value={formatPercent(discrepancyRate * 100)}
          description="Discrepancias de inventario por cada 100 pedidos de salida."
        />
      </section>

      <Card>
        <h2 className="font-serif text-2xl text-ink">Detalle por almacén y cliente</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm text-ink">
            <thead>
              <tr className="border-b border-ink/10 text-ink/70">
                {HEADERS.map((header, i) => (
                  <th key={header} scope="col" className={`py-2 font-medium ${i ? "pl-4" : ""} ${i > 1 ? "text-right" : ""}`}>
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {report.entries.map((entry) => 
                <tr className="border-b border-ink/5 last:border-0" key={entry.warehouse + entry.clientId}>
                  <td className="py-2">{entry.warehouse}</td>
                  <td className="py-2 pl-4">{entry.clientId}</td>
                  <td className="py-2 pl-4 text-right">{entry.inboundUnitsCount}</td>
                  <td className="py-2 pl-4 text-right">{entry.outboundOrdersCount}</td>
                  <td className="py-2 pl-4 text-right">{entry.stockoutEventsCount}</td>
                  <td className="py-2 pl-4 text-right">{formatPercent(entry.discrepancyRate * 100)}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
