"use client";

import { useReportWebVitals } from "next/web-vitals";
import { getClientId, track } from "@/services/telemetry";

type Metric = Parameters<Parameters<typeof useReportWebVitals>[0]>[0];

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

export default function WebVitals() {
  useReportWebVitals(reportMetric);
  return null;
}