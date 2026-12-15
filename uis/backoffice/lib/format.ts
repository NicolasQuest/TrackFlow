/**
 * Formatea un entero con separador de miles según el formato español.
 *
 * @param value Número a formatear.
 * @returns Cadena como "1.284".
 */
export function formatNumber(value: number): string {
  return new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0 }).format(
    value,
  );
}

/**
 * Formatea un porcentaje con un decimal.
 *
 * @param value Porcentaje expresado de 0 a 100.
 * @returns Cadena como "94,6 %".
 */
export function formatPercent(value: number): string {
  return `${new Intl.NumberFormat("es-ES", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value)} %`;
}

/**
 * Formatea una variación con signo explícito.
 *
 * @param value Variación en puntos porcentuales.
 * @returns Cadena como "+4,2 %" o "-0,8 %".
 */
export function formatDelta(value: number): string {
  const sign = value > 0 ? "+" : "";
  return `${sign}${new Intl.NumberFormat("es-ES", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value)} %`;
}

/**
 * Formatea un número con un decimal fijo (por ejemplo, un peso en kg).
 *
 * @param value Número a formatear.
 * @returns Cadena como "2,4".
 */
export function formatDecimal(value: number): string {
  return new Intl.NumberFormat("es-ES", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value);
}

/**
 * Devuelve el día de la semana abreviado de una fecha ISO.
 *
 * Se interpreta en UTC para que `2026-12-14` sea siempre lunes, sin depender
 * de la zona horaria del navegador.
 *
 * @param isoDate Fecha en formato `YYYY-MM-DD`.
 * @returns Cadena como "Lun".
 */
export function formatWeekday(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  const label = new Intl.DateTimeFormat("es-ES", {
    weekday: "short",
    timeZone: "UTC",
  }).format(date);
  return label.charAt(0).toUpperCase() + label.slice(1).replace(".", "");
}
