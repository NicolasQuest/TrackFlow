import { Suspense } from "react";
import Card from "@/components/Card";
import ShipmentsData from "@/components/ShipmentsData";
import Spinner from "@/components/Spinner";

export const metadata = { title: "TrackFlow Backoffice | Envíos" };

/**
 * Página de envíos: tabla de envíos recientes de la marca del usuario que
 * inició sesión, con búsqueda, filtro por transportista y orden.
 *
 * Los datos se piden en el servidor y la sección va envuelta en `Suspense`:
 * la página aparece al instante con un indicador de carga.
 */
export default function ShipmentsPage() {
  return (
    <main className="flex flex-col gap-6 p-6">
      <Suspense
        fallback={
          <Card id="shipments">
            <h2 className="font-serif text-2xl text-ink">Envíos recientes</h2>
            <Spinner label="Cargando envíos" />
          </Card>
        }
      >
        <ShipmentsData />
      </Suspense>
    </main>
  );
}
