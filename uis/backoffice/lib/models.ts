/** Estado de un envío, tal como lo devuelve la API. */
export type ShipmentStatus =
  | "pendiente"
  | "enviado"
  | "entregado"
  | "incidencia";

/** Un envío tal como lo devuelve `GET /shipments` (nombres en snake_case). */
export type Shipment = {
  id: number;
  tracking_number: string;
  carrier: string;
  origin: string;
  destination: string;
  status: ShipmentStatus;
  /** Peso del paquete en kilogramos. */
  weight_kg: number;
  /** Fechas en formato ISO 8601. */
  created_at: string;
  promised_at: string;
  /** Es `null` mientras el envío no se ha entregado. */
  delivered_at: string | null;
};

/** Respuesta paginada de `GET /shipments`. */
export type ShipmentsResponse = {
  items: Shipment[];
  /** Total de envíos que cumplen el filtro, sin paginar. */
  total: number;
  page: number;
  page_size: number;
};

/** Indicador clave (KPI) mostrado en una tarjeta del panel. */
export type Kpi = {
  label: string;
  /** Valor ya numérico; el formato lo decide el componente. */
  value: number;
  /** Tipo de formato a aplicar al valor. */
  format: "number" | "percent";
  /**
   * Variación respecto al periodo anterior, en puntos porcentuales.
   * Es opcional: la API aún no la calcula y la tarjeta no la muestra si falta.
   */
  delta?: number;
};

/** Cantidad de envíos de un día, para el gráfico semanal. */
export type DailyShipments = {
  /** Etiqueta del día para mostrar (por ejemplo, "Lun"). */
  day: string;
  total: number;
};

/** Un punto de `GET /shipments/weekly`: el día llega como fecha ISO. */
export type WeeklyPoint = {
  /** Fecha en formato `YYYY-MM-DD`. */
  day: string;
  total: number;
};

/** Una sección del menú de navegación del panel. */
export type NavItem = {
  href: string;
  label: string;
};
/** Formato de respuesta del KPI */
export type KpisResponse = {
  brand_id: number;
  shipments_today: number;
  open_incidents: number;
  on_time_pct: number;
};

/** Criterio de ordenación de la tabla de envíos. */
export type ShipmentSortKey = "recent" | "weight" | "destination";

/** Stock de un SKU en un almacén (una fila de `GET /inventory`). */
export type InventoryItem = {
  sku: string;
  name: string;
  category: string;
  /** Código del almacén (por ejemplo `zaragoza`). */
  warehouse: string;
  /** Nombre del almacén para mostrar. */
  warehouse_name: string;
  quantity: number;
  /** Stock mínimo: por debajo de este valor hay que reponer. */
  min_stock: number;
};

/** Un almacén de TrackFlow (una fila de `GET /warehouses`). */
export type WarehouseItem = {
  code: string;
  name: string;
  country: string;
};
