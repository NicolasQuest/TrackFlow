"use client";

import { useMemo, useState } from "react";
import Card from "@/components/Card";
import ShipmentsTable from "@/components/ShipmentsTable";
import ShipmentsToolbar from "@/components/ShipmentsToolbar";
import type { Shipment, ShipmentSortKey, ShipmentsResponse } from "@/lib/models";

/** Propiedades de la sección de envíos. */
type ShipmentsSectionProps = {
  /** Envíos pedidos en el servidor por `ShipmentsData`; `null` si la petición falló. */
  data: ShipmentsResponse | null;
};

/**
 * Lista vacía estable. Mientras no hay datos se usa esta constante en lugar de
 * un `[]` nuevo, para que las dependencias de `useMemo` no cambien en cada render.
 */
const NO_ROWS: readonly Shipment[] = [];

/**
 * Tabla de envíos recientes con búsqueda, filtro por transportista y orden.
 *
 * Es un Client Component porque guarda el estado de la barra (texto,
 * transportista y orden). No pide datos: los recibe por props de
 * `ShipmentsData` (Server Component). El filtrado y la ordenación se hacen en
 * el cliente sobre esas filas. Si `data` es `null`, muestra un aviso de error
 * dentro de la misma tarjeta.
 */
export default function ShipmentsSection({ data }: ShipmentsSectionProps) {
  const [query, setQuery] = useState("");
  const [carrier, setCarrier] = useState("");
  const [sortKey, setSortKey] = useState<ShipmentSortKey>("recent");

  const rows = data?.items ?? NO_ROWS;

  /** Transportistas que aparecen en las filas, sin repetir y ordenados. */
  const carriers = useMemo(() => [...new Set(rows.map((shipment) => shipment.carrier))].sort(), [rows]);

  const visible = useMemo(() => { 
    const text = query.trim().toLowerCase();

    const filtered = rows.filter((shipment) => {
      const matchesCarrier = carrier === "" || shipment.carrier === carrier;
      const matchesText = 
        text === "" ||
        shipment.tracking_number.toLowerCase().includes(text) ||
        shipment.destination.toLowerCase().includes(text) ||
        shipment.carrier.toLowerCase().includes(text);
      return matchesCarrier && matchesText;
    });

    const sorted = [...filtered];
    if (sortKey === "weight") {
      sorted.sort((a,b) => b.weight_kg - a.weight_kg);
    } else if (sortKey === "destination") {
      sorted.sort((a,b) => a.destination.localeCompare(b.destination));
    }

    return sorted;
  }, [rows, query, carrier, sortKey]);

  return (
    <Card id="shipments">
      <h2 className="font-serif text-2xl text-ink">Envíos recientes</h2>

      {data === null ? (
        <p role="alert" className="mt-4 text-sm text-ink/70">
          No se pudieron cargar los envíos. Inténtalo de nuevo más tarde.
        </p>
      ) : (
        <>
          <ShipmentsToolbar
            query={query}
            onQueryChange={setQuery}
            carrier={carrier}
            onCarrierChange={setCarrier}
            carriers={carriers}
            sortKey={sortKey}
            onSortChange={setSortKey}
          />

          <p className="mt-4 text-sm text-ink/70" aria-live="polite">
            Mostrando {visible.length} de {rows.length} envíos.
          </p>

          {visible.length === 0 ? (
            <p className="mt-4 text-sm text-ink/70">
              Ningún envío coincide con la búsqueda.
            </p>
          ) : (
            <ShipmentsTable shipments={visible} />
          )}
        </>
      )}
    </Card>
  );
}
