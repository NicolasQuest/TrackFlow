import Card from "@/components/Card";
import { formatNumber } from "@/lib/format";
import type { DailyShipments } from "@/lib/models";

/** Propiedades del gráfico semanal. */
type WeeklyChartProps = {
  /** Envíos por día, en orden cronológico. */
  data: readonly DailyShipments[];
};

/**
 * Gráfico de barras de envíos por día, hecho solo con HTML y CSS (sin
 * librerías de gráficos) para no añadir JavaScript al cliente.
 *
 * La altura de cada barra es proporcional al máximo de la serie.
 */
export default function WeeklyChart({ data }: WeeklyChartProps) {
  // `|| 1` evita dividir por cero si todos los días valen 0.
  const max = Math.max(...data.map((item) => item.total)) || 1;

  return (
    <Card>
      <h2 className="font-serif text-2xl text-ink">Envíos de la semana</h2>

      <ul className="mt-6 flex h-52 gap-1.5 sm:gap-3">
        {data.map((item) => (
          <li key={item.day} className="flex h-full min-w-0 flex-1 flex-col items-center gap-2">
            <span className="text-[10px] text-ink/70 sm:text-xs">
              {formatNumber(item.total)}
            </span>
            <div className="flex w-full flex-1 items-end">
              <div
                className="w-full rounded-t-md bg-accent"
                style={{ height: `${(item.total / max) * 100}%` }}
              />
            </div>
            <span className="text-xs text-ink">{item.day}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
