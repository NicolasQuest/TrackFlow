import type { NavItem } from "@/lib/models";

/**
 * Secciones del menú lateral y del menú móvil. Por ahora son de relleno
 * (mockup): solo "Resumen" tiene página.
 */
export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", label: "Resumen", current: true },
  { href: "#envios", label: "Envíos", current: false },
  { href: "#devoluciones", label: "Devoluciones", current: false },
  { href: "#transportistas", label: "Transportistas", current: false },
];
