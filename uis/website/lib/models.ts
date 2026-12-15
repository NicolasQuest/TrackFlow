/** Un servicio de TrackFlow mostrado en una tarjeta. */
export type Service = {
  /** Número ordinal que se muestra como adorno (por ejemplo, "01"). */
  number: string;
  /** Nombre corto del servicio. */
  title: string;
  /** Descripción breve del servicio. */
  description: string;
};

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
