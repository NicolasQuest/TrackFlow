import { Suspense } from "react";
import Card from "@/components/Card";
import KpiSection from "@/components/KpiSection";
import ShipmentsData from "@/components/ShipmentsData";
import Spinner from "@/components/Spinner";
import WeeklySection from "@/components/WeeklySection";

/**
 * Página principal del backoffice: indicadores, gráfico semanal y últimos
 * envíos, todos con datos reales de la API.
 *
 * Cada sección pide sus datos en el servidor y va envuelta en su propio
 * `Suspense`: la página se muestra al instante con un indicador de carga en
 * cada hueco, y cada sección aparece (streaming) en cuanto tiene sus datos,
 * sin esperar a las demás.
 */
export default function Dashboard() {
  return (
    <main className="flex flex-col gap-6 p-6">
      {/* Marca fija hasta que la marca salga del token (JWT). */}
      <Suspense
        fallback={
          <section aria-busy="true" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <div className="col-span-full">
              <Spinner label="Cargando indicadores" />
            </div>
          </section>
        }
      >
        <KpiSection brandId={1} />
      </Suspense>

      <Suspense
        fallback={
          <Card>
            <h2 className="font-serif text-2xl text-ink">Envíos de la semana</h2>
            <Spinner label="Cargando envíos de la semana" />
          </Card>
        }
      >
        <WeeklySection brandId={1} />
      </Suspense>

      <Suspense
        fallback={
          <Card id="envios">
            <h2 className="font-serif text-2xl text-ink">Envíos recientes</h2>
            <Spinner label="Cargando envíos" />
          </Card>
        }
      >
        <ShipmentsData brandId={1} />
      </Suspense>
    </main>
  );
}
