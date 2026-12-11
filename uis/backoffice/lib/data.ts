import type { DailyShipments, Kpi, Shipment } from "@/lib/models";

/** KPI del panel principal (datos de ejemplo, sin backend). */
export const KPIS: readonly Kpi[] = [
  { label: "Envíos hoy", value: 1284, format: "number", delta: 4.2 },
  { label: "Entregas a tiempo", value: 94.6, format: "percent", delta: 1.1 },
  { label: "Devoluciones", value: 21.3, format: "percent", delta: -0.8 },
  { label: "Incidencias abiertas", value: 37, format: "number", delta: -12.5 },
];

/** Envíos por día de la última semana (datos de ejemplo). */
export const WEEKLY_SHIPMENTS: readonly DailyShipments[] = [
  { day: "Lun", total: 1120 },
  { day: "Mar", total: 1240 },
  { day: "Mié", total: 1180 },
  { day: "Jue", total: 1310 },
  { day: "Vie", total: 1405 },
  { day: "Sáb", total: 860 },
  { day: "Dom", total: 540 },
];

/** Últimos envíos (datos de ejemplo). */
export const SHIPMENTS: readonly Shipment[] = [
  { id: "TF-10482", brand: "Nórdika", carrier: "UPS", destination: "Los Ángeles, EE. UU.", status: "En tránsito", weightKg: 2.4 },
  { id: "TF-10481", brand: "Casa Alba", carrier: "SEUR", destination: "Madrid, España", status: "Entregado", weightKg: 1.1 },
  { id: "TF-10480", brand: "Nórdika", carrier: "FedEx", destination: "Austin, EE. UU.", status: "Incidencia", weightKg: 5.8 },
  { id: "TF-10479", brand: "Vela Sports", carrier: "MRW", destination: "Zaragoza, España", status: "En almacén", weightKg: 0.9 },
  { id: "TF-10478", brand: "Casa Alba", carrier: "DHL", destination: "Valencia, España", status: "En tránsito", weightKg: 3.2 },
  { id: "TF-10477", brand: "Vela Sports", carrier: "UPS", destination: "Denver, EE. UU.", status: "Entregado", weightKg: 1.7 },
  { id: "TF-10476", brand: "Nórdika", carrier: "SEUR", destination: "Sevilla, España", status: "Entregado", weightKg: 2.0 },
  { id: "TF-10475", brand: "Casa Alba", carrier: "FedEx", destination: "Miami, EE. UU.", status: "En tránsito", weightKg: 4.6 },
];
