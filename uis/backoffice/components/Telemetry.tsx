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
export default function Telemetry({ session }: { session: SessionInfo | null }) {
    const pathname = usePathname();
    const lastPath = useRef<string | null>(null);
    const section = SECTIONS[pathname];

  useEffect(() => {
    setTelemetrySession(session);
  }, [session]);

  useEffect(() => {
    if (!session || !section || lastPath.current === pathname) return;

    lastPath.current = pathname;

    track("page_viewed",{path: pathname, section, client_id: session.clientId})
  },[pathname, session])

  return null;
}