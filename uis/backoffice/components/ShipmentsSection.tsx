"use client";

import Card from "@/components/Card";
import ShipmentsTable from "@/components/ShipmentsTable";
import Spinner from "@/components/Spinner";
import { useApi } from "@/hooks/useApi";
import { fetchShipments } from "@/lib/api";

/** Propiedades de la sección de últimos envíos. */
type ShipmentsSectionProps = {
  /** Marca cuyos envíos se muestran. */
  brandId: number;
};

/** Cantidad de envíos que se muestran (los más recientes). */
const LATEST_COUNT = 8;

/**
 * Tabla de últimos envíos con datos reales de la API.
 *
 * Es un Client Component porque usa `useApi`. Pide la primera página (los más
 * recientes) y muestra carga o error dentro de una tarjeta.
 */
export default function ShipmentsSection({ brandId }: ShipmentsSectionProps) {
  const { data, error, isLoading } = useApi(
    () => fetchShipments(brandId, 1, LATEST_COUNT),
    [brandId],
  );

  if (data && !error && !isLoading) {
    return <ShipmentsTable shipments={data.items} />;
  }

  return (
    <Card id="envios">
      <h2 className="font-serif text-2xl text-ink">Últimos envíos</h2>
      {isLoading ? (
        <Spinner label="Cargando envíos" />
      ) : (
        <p role="alert" className="mt-4 text-sm text-ink/70">
          No se pudieron cargar los envíos. Inténtalo de nuevo más tarde.
        </p>
      )}
    </Card>
  );
}
