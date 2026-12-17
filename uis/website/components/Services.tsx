import { Suspense } from "react";
import ServiceCard from "@/components/ServiceCard";
import Spinner from "@/components/Spinner";
import { fetchServices } from "@/lib/api";
import type { ServiceResponse } from "@/lib/models";

/**
 * Tarjetas de servicios: pide el catálogo a la API en el servidor.
 *
 * Es un Server Component asíncrono. Mientras llegan los datos, el `Suspense` de
 * `Services` muestra el indicador de carga; si la petición falla, un aviso.
 */
async function ServiceCards() {
  let data: ServiceResponse[];
  try {
    data = await fetchServices();
  } catch {
    return (
      <p role="alert" className="mt-10 text-ink/70">
        No se pudieron cargar los servicios. Inténtalo de nuevo más tarde.
      </p>
    );
  }

  return (
    <div className="mt-10 grid gap-6 md:grid-cols-3">
      {data.map((service, index) => (
        <ServiceCard
          key={service.title}
          number={String(index + 1).padStart(2, "0")}
          {...service}
        />
      ))}
    </div>
  );
}

/**
 * Sección de servicios: tarjetas con lo que TrackFlow hace por las marcas,
 * cargadas desde la API (`GET /services`). Su identificador `servicios` es el
 * destino del enlace de la cabecera.
 *
 * El título se muestra al instante y las tarjetas llegan por streaming: el
 * `Suspense` enseña un indicador de carga hasta que `ServiceCards` tiene sus datos.
 */
export default function Services() {
  return (
    <section id="servicios" className="bg-paper text-ink">
      <div className="mx-auto w-full max-w-6xl px-6 py-16 md:py-24">
        <h2 className="font-serif text-3xl md:text-4xl">
          Qué hacemos por tu marca
        </h2>
        <Suspense
          fallback={
            <div className="mt-10">
              <Spinner label="Cargando servicios" />
            </div>
          }
        >
          <ServiceCards />
        </Suspense>
      </div>
    </section>
  );
}
