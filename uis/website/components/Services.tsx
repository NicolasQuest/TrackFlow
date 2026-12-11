import ServiceCard from "@/components/ServiceCard";

/** Servicios que ofrece TrackFlow, según el briefing de la empresa. */
const SERVICES = [
  {
    number: "01",
    title: "Almacén",
    description:
      "Almacenamos tu inventario en Los Ángeles y Zaragoza, y preparamos y empaquetamos cada pedido.",
  },
  {
    number: "02",
    title: "Última milla",
    description:
      "Enviamos los pedidos a través de una red de 8 transportistas en Estados Unidos y España.",
  },
  {
    number: "03",
    title: "Devoluciones",
    description:
      "Gestionamos lo que ocurre cuando un producto vuelve: aprobación, recogida y reacondicionado.",
  },
] as const;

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
