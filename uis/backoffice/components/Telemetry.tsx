"use client";

import type { SessionInfo } from "@/lib/models";
import { setTelemetrySession, track } from "@/services/telemetry";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const SECTIONS: Record<string, string> = {
    "/": "summary",
    "/inventory": "inventory",
    "/shipments": "shipments",
};

/**
 * Conecta la sesión con la telemetría y registra accesos y páginas vistas.
 *
 * No pinta nada. Vive en el layout con sesión, así que al cerrarla se desmonta
 * y el servicio olvida al usuario. El orden de los efectos importa: la sesión
 * se apunta antes de registrar eventos.
 */
export default function Telemetry({ session }: { session: SessionInfo | null }) {
  const pathname = usePathname();
  const lastPath = useRef<string | null>(null);
  const section = SECTIONS[pathname];

  useEffect(() => {
    setTelemetrySession(session);
    return () => setTelemetrySession(null);
  }, [session]);

  // Cada login crea un sessionId nuevo: si ya está guardado, es una recarga u otra pestaña
  useEffect(() => {
    if (!session || localStorage.getItem("lastLogin") === session.sessionId) return;

    localStorage.setItem("lastLogin", session.sessionId);
    track("login_succeeded", { client_id: session.clientId });
  }, [session]);

  useEffect(() => {
    if (!session || !section || lastPath.current === pathname) return;

    lastPath.current = pathname;
    localStorage.setItem("lastPath", pathname);
    track("page_viewed", { path: pathname, section, client_id: session.clientId });
  }, [pathname, section, session]);

  return null;
}
