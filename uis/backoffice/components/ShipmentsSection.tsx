"use client";

import { use, useMemo, useState } from "react";
import Card from "@/components/Card";
import ShipmentsTable from "@/components/ShipmentsTable";
import ShipmentsToolbar from "@/components/ShipmentsToolbar";
import Spinner from "@/components/Spinner";
import { useApi } from "@/hooks/useApi";
import { fetchShipments } from "@/lib/api";
import type { Shipment, ShipmentSortKey } from "@/lib/models";

/** Propiedades de la sección de envíos. */
type ShipmentsSectionProps = {
  /** Marca cuyos envíos se muestran. */
  brandId: number;
};

/** Cantidad de envíos que se piden a la API (el máximo que admite el endpoint). */
const PAGE_SIZE = 100;

/**
 * Lista vacía estable. Mientras no hay datos se usa esta constante en lugar de
 * un `[]` nuevo, para que las dependencias de `useMemo` no cambien en cada render.
 */
const NO_ROWS: readonly Shipment[] = [];

/**
 * Tabla de envíos recientes con búsqueda, filtro por transportista y orden.
 *
 * Es un Client Component porque usa `useApi` y guarda el estado de la barra.
 * Pide los envíos más recientes de la marca y el filtrado y la ordenación se
 * hacen en el cliente sobre esas filas. Muestra carga o error dentro de la
 * misma tarjeta.
 */
export default function ShipmentsSection({ brandId }: ShipmentsSectionProps) {
  const { data, error, isLoading } = useApi(
    () => fetchShipments(brandId, 1, PAGE_SIZE),
    [brandId],
  );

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
    <Card id="envios">
      <h2 className="font-serif text-2xl text-ink">Envíos recientes</h2>

      {isLoading && <Spinner label="Cargando envíos" />}

      {!isLoading && error && (
        <p role="alert" className="mt-4 text-sm text-ink/70">
          No se pudieron cargar los envíos. Inténtalo de nuevo más tarde.
        </p>
      )}

      {!isLoading && !error && data && (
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
