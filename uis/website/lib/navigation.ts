import type { NavLink } from "@/lib/models";

/**
 * Enlaces de la navegación principal. Cada `href` es el `id` de una sección de
 * la página de inicio (`Services`, `Stats` y `Contact`).
 */
export const NAV_LINKS: readonly NavLink[] = [
  { href: "#servicios", label: "Servicios" },
  { href: "#cifras", label: "Cifras" },
  { href: "#contacto", label: "Contacto" },
];
