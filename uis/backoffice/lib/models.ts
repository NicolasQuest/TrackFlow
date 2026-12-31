/** Estado de un envío, tal como lo devuelve la API. */
export type ShipmentStatus =
  | "pendiente"
  | "enviado"
  | "entregado"
  | "incidencia";

/** Un envío tal como lo devuelve `GET /shipments` (con los nombres ya en camelCase). */
export type Shipment = {
  id: number;
  trackingNumber: string;
  carrier: string;
  origin: string;
  destination: string;
  status: ShipmentStatus;
  /** Peso del paquete en kilogramos. */
  weightKg: number;
  /** Fechas en formato ISO 8601. */
  createdAt: string;
  promisedAt: string;
  /** Es `null` mientras el envío no se ha entregado. */
  deliveredAt: string | null;
};

/** Respuesta paginada de `GET /shipments`. */
export type ShipmentsResponse = {
  items: Shipment[];
  /** Total de envíos que cumplen el filtro, sin paginar. */
  total: number;
  page: number;
  pageSize: number;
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
  brandId: number;
  shipmentsToday: number;
  openIncidents: number;
  onTimePct: number;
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
  warehouseName: string;
  quantity: number;
  /** Stock mínimo: por debajo de este valor hay que reponer. */
  minStock: number;
};

/** Un almacén de TrackFlow (una fila de `GET /warehouses`). */
export type WarehouseItem = {
  code: string;
  name: string;
  country: string;
};

/** Cuerpo para crear una orden de entrada o de salida. */
export type OrderInput = {
  sku: string;
  /** Código del almacén (por ejemplo `zaragoza`). */
  warehouse: string;
  quantity: number;
};

/** Respuesta de `POST /inbound-orders`: la orden creada y el stock resultante. */
export type OrderResponse = {
  /** Identificador de la orden creada. */
  id: number;
  sku: string;
  warehouse: string;
  /** Unidades que movió la orden. */
  quantity: number;
  /** Stock que queda en ese almacén tras la orden. */
  newQuantity: number;
};

/** Respuesta de `POST /outbound-orders`: lo anterior y si la salida cruzó el stock mínimo. */
export type OutboundOrderResponse = OrderResponse & {
  thresholdTriggered: boolean;
  minStock: number;
};

/** Cuerpo para registrar un conteo físico de un SKU en un almacén. */
export type CountInput = {
  sku: string;
  /** Código del almacén (por ejemplo `zaragoza`). */
  warehouse: string;
  /** Unidades que se han contado; puede ser 0. */
  countedQuantity: number;
};

/** Respuesta de `POST /inventory/counts`: lo que decía el sistema, lo contado y la diferencia. */
export type InventoryCountResponse = {
  /** Identificador del conteo guardado. */
  id: number;
  sku: string;
  warehouse: string;
  /** Stock que tenía el sistema en el momento del conteo. */
  expectedQuantity: number;
  countedQuantity: number;
  /** Contado menos esperado; negativo si faltan unidades. */
  difference: number;
  /** `true` si lo contado no coincide con el sistema. */
  discrepancy: boolean;
};

/** Resultado de una petición que puede ser rechazada por la API: los datos o el motivo. */
export type ApiResult<T> = { ok: true; data: T;} | { ok: false; error: string; status?: number; code?: string, availableQuantity?: number };

/** Evento de telemetría, con los mismos campos que `TelemetryEvent` en el backend. */
export type TelemetryEvent = {
  eventId: string;
  timestamp: string;
  sessionId: string;
  userId: number | null;
  event_type: string;
  schemaVersion: string;
  requestId: string;
  properties: Record<string, unknown>;
};

/** Datos de la sesión que usa la telemetría. */
export type SessionInfo = { sessionId: string; userId: number; clientId: number};

/**
 * Informe de `GET /telemetry/report`, con las claves ya en `camelCase`
 * (las convierte `apiGet`). Las tasas van de 0 a 1.
 */
export type TelemetryReportData = {
  period: { from: string; to: string };
  metrics: {
    eventsPerDay: { date: string; count: number }[];
    errorRateByType: { date: string; eventType: string; errors: number; total: number; errorRate: number }[];
    authFailureRate: { date: string; failed: number; attempts: number; failureRate: number }[];
    pageLoadByMetric: { date: string; metric: string; avgValue: number; samples: number }[];
  };
};

/**
 * Desempeño semanal de `GET /reporting/weekly-warehouse-client-performance`, con
 * las claves ya en `camelCase` (las convierte `apiGet`).
 *
 * `weekStart` es el lunes de la semana (`YYYY-MM-DD`) y `entries` trae una fila
 * por almacén y cliente. `discrepancyRate` va de 0 en adelante: 1 es el 100 %.
 */
export type WeeklyReportData = {
   weekStart: string,
   entries: {
      warehouse: string,
      clientId: string,
      inboundUnitsCount: number,
      outboundOrdersCount: number,
      stockoutEventsCount: number,
      discrepancyEventsCount: number,
      discrepancyRate: number,
   }[],
};
