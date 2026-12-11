import ServiceCard from "@/components/ServiceCard";
import { SERVICES } from "@/lib/data";

/**
 * Sección de servicios: tres tarjetas con lo que TrackFlow hace por las
 * marcas. Su identificador `servicios` es el destino del enlace de la
 * cabecera.
 */
export default function Services() {
  return (
    <section id="servicios" className="bg-paper text-ink">
      <div className="mx-auto w-full max-w-6xl px-6 py-16 md:py-24">
        <h2 className="font-serif text-3xl md:text-4xl">
          Qué hacemos por tu marca
        </h2>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {SERVICES.map((service) => (
            <ServiceCard key={service.number} {...service} />
          ))}
        </div>
      </div>
    </section>
  );
}
