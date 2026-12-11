/** Estado posible de un envío. */
export type ShipmentStatus =
  | "En tránsito"
  | "Entregado"
  | "Incidencia"
  | "En almacén";

/** Un envío mostrado en la tabla del panel. */
export type Shipment = {
  id: string;
  brand: string;
  carrier: string;
  destination: string;
  status: ShipmentStatus;
  /** Peso del paquete en kilogramos. */
  weightKg: number;
};

/** Indicador clave (KPI) mostrado en una tarjeta del panel. */
export type Kpi = {
  label: string;
  /** Valor ya numérico; el formato lo decide el componente. */
  value: number;
  /** Tipo de formato a aplicar al valor. */
  format: "number" | "percent";
  /** Variación respecto al periodo anterior, en puntos porcentuales. */
  delta: number;
};

/** Cantidad de envíos de un día, para el gráfico semanal. */
export type DailyShipments = {
  day: string;
  total: number;
};

/** Una sección del menú de navegación del panel. */
export type NavItem = {
  href: string;
  label: string;
  /** Indica si es la página actual. */
  current: boolean;
};
