"use client";

import ServiceCard from "@/components/ServiceCard";
import Spinner from "@/components/Spinner";
import { useApi } from "@/hooks/useApi";
import { fetchServices } from "@/lib/api";

/**
 * Sección de servicios: tarjetas con lo que TrackFlow hace por las marcas,
 * cargadas desde la API (`GET /services`). Su identificador `servicios` es el
 * destino del enlace de la cabecera.
 *
 * Es un Client Component porque usa `useApi`. Muestra un indicador de
 * carga mientras llegan los datos y un aviso si la petición falla.
 */
export default function Services() {
  const { data, error, isLoading } = useApi(() => fetchServices(), []);

  return (
    <section id="servicios" className="bg-paper text-ink">
      <div className="mx-auto w-full max-w-6xl px-6 py-16 md:py-24">
        <h2 className="font-serif text-3xl md:text-4xl">
          Qué hacemos por tu marca
        </h2>
        <div
          aria-busy={isLoading}
          className="mt-10 grid gap-6 md:grid-cols-3"
        >
          {isLoading && (
            <div className="col-span-full">
              <Spinner label="Cargando servicios" />
            </div>
          )}
          {!isLoading && error && (
            <p role="alert" className="col-span-full text-ink/70">
              No se pudieron cargar los servicios. Inténtalo de nuevo más tarde.
            </p>
          )}
          {!isLoading &&
            !error &&
            data?.map((service, index) => (
              <ServiceCard
                key={service.title}
                number={String(index + 1).padStart(2, "0")}
                {...service}
              />
            ))}
        </div>
      </div>
    </section>
  );
}
