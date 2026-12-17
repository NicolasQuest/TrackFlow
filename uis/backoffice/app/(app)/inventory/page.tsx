import { Suspense } from "react";
import Card from "@/components/Card";
import InventoryData from "@/components/InventoryData";
import Spinner from "@/components/Spinner";

export const metadata = { title: "TrackFlow Backoffice | Inventario" };

/**
 * Página de inventario: stock de la marca del usuario que inició sesión, por
 * SKU y almacén, con filtro por almacén.
 *
 * Los datos se piden en el servidor y la sección va envuelta en `Suspense`:
 * la página aparece al instante con un indicador de carga.
 */
export default function InventoryPage() {
  return (
    <main className="flex flex-col gap-6 p-6">
      <Suspense
        fallback={
          <Card id="inventory">
            <h2 className="font-serif text-2xl text-ink">Inventario</h2>
            <Spinner label="Cargando inventario" />
          </Card>
        }
      >
        <InventoryData />
      </Suspense>
    </main>
  );
}
