import type { Service } from "@/lib/models";

/** Servicios que ofrece TrackFlow, según el briefing de la empresa. */
export const SERVICES: readonly Service[] = [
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
];
