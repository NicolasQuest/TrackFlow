/** Un enlace de la navegación principal. */
export type NavLink = {
  href: string;
  label: string;
};

/** Un servicio tal como lo devuelve `GET /services` (sin el número ordinal). */
export type ServiceResponse = {
  title: string;
  description: string;
};

/** Un servicio de TrackFlow mostrado en una tarjeta. */
export type Service = ServiceResponse & {
  /** Número ordinal que se muestra como adorno (por ejemplo, "01"). */
  number: string;
};

/** Cifras globales de TrackFlow tal como las devuelve `GET /stats`. */
export type StatsResponse = {
  shipments_total: number;
  on_time_pct: number;
  brands: number;
  carriers: number;
  countries: number;
};