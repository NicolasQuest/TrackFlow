"use client";

import Card from "@/components/Card";
import Spinner from "@/components/Spinner";
import WeeklyChart from "@/components/WeeklyChart";
import { useApi } from "@/hooks/useApi";
import { fetchWeekly } from "@/lib/api";
import { formatWeekday } from "@/lib/format";

/** Propiedades de la sección del gráfico semanal. */
type WeeklySectionProps = {
  /** Marca cuyos envíos se muestran. */
  brandId: number;
};

/**
 * Gráfico semanal con datos reales de la API.
 *
 * Es un Client Component porque usa `useApi`. Traduce las fechas ISO a días
 * abreviados ("Lun", "Mar"...) y muestra carga o error dentro de una tarjeta.
 */
export default function WeeklySection({ brandId }: WeeklySectionProps) {
  const { data, error, isLoading } = useApi(
    () => fetchWeekly(brandId),
    [brandId],
  );

  if (data && !error && !isLoading) {
    const points = data.map((point) => ({
      day: formatWeekday(point.day),
      total: point.total,
    }));
    return <WeeklyChart data={points} />;
  }

  return (
    <Card>
      <h2 className="font-serif text-2xl text-ink">Envíos de la semana</h2>
      {isLoading ? (
        <Spinner label="Cargando envíos de la semana" />
      ) : (
        <p role="alert" className="mt-4 text-sm text-ink/70">
          No se pudo cargar el gráfico. Inténtalo de nuevo más tarde.
        </p>
      )}
    </Card>
  );
}
