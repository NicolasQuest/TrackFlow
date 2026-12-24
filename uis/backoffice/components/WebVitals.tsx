"use client";

import { useReportWebVitals } from "next/web-vitals";
import { getClientId, track } from "@/services/telemetry";

type Metric = Parameters<Parameters<typeof useReportWebVitals>[0]>[0];

/**
 * Registra una métrica como `page_load_recorded`.
 *
 * Está fuera del componente para que no cambie en cada render: si cambiara, Next
 * volvería a registrar los medidores y saldrían repetidas.
 */
const reportMetric = (metric: Metric) => {
    const VITALS = ["TTFB", "FCP", "LCP", "CLS", "INP"];
    if (!VITALS.includes(metric.name)) return;

    track("page_load_recorded", 
        { 
            path:  window.location.pathname, 
            metric: metric.name, 
            value: metric.value, 
            client_id : getClientId() 
        }
    )
};

/** Mide el rendimiento de carga de todas las páginas. No pinta nada; va una sola vez, en el layout raíz. */
export default function WebVitals() {
  useReportWebVitals(reportMetric);
  return null;
}
