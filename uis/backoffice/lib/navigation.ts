import type { NavItem } from "@/lib/models";

/**
 * Secciones del menú lateral y del menú móvil. "Devoluciones" y
 * "Transportistas" son de relleno (mockup); el resto tiene página.
 */
export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", label: "Resumen" },
  { href: "/inventory", label: "Inventario" },
  { href: "/shipments", label: "Envíos" },
  { href: "/reporting", label: "Desempeño semanal" },
  { href: "/telemetry", label: "Telemetría" },
  { href: "#returns", label: "Devoluciones" },
  { href: "#carriers", label: "Transportistas" },
];

/**
 * Indica si un elemento del menú corresponde a la página actual.
 *
 * Los enlaces de relleno (`#...`) nunca están activos. "/" solo coincide con
 * la ruta exacta; el resto, también con sus subrutas.
 *
 * @param pathname Ruta actual, por ejemplo `/shipments`.
 * @param href Destino del elemento del menú.
 */
export function isCurrentPath(pathname: string, href: string): boolean {
  if (!href.startsWith("/")) return false;
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Título de la página actual para la barra superior: la etiqueta del elemento
 * del menú que coincide con la ruta, o "Resumen" si ninguno coincide.
 *
 * @param pathname Ruta actual, por ejemplo `/shipments`.
 */
export function getPageTitle(pathname: string): string {
  return NAV_ITEMS.find((item) => isCurrentPath(pathname, item.href))?.label ?? "Resumen";
}
