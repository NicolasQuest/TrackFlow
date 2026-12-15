import Card from "@/components/Card";
import { formatDelta, formatNumber, formatPercent } from "@/lib/format";
import type { Kpi } from "@/lib/models";

/**
 * Tarjeta con un indicador clave: etiqueta, valor y variación.
 *
 * Es un componente de presentación: solo recibe datos por props.
 */
export default function KpiCard({ label, value, format, delta }: Kpi) {
  const shown = format === "percent" ? formatPercent(value) : formatNumber(value);

  return (
    <Card as="article">
      <p className="text-sm text-ink/70">{label}</p>
      <p className="mt-2 font-serif text-4xl text-ink">{shown}</p>
      {delta !== undefined && (
        <p className="mt-2 text-sm text-ink/70">
          {formatDelta(delta)} vs. semana anterior
        </p>
      )}
    </Card>
  );
}
