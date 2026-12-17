import type { NavItem } from "@/lib/models";

/**
 * Secciones del menú lateral y del menú móvil. "Resumen" y "Envíos" tienen
 * página; "Devoluciones" y "Transportistas" son de relleno (mockup).
 */
export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", label: "Resumen" },
  { href: "/envios", label: "Envíos" },
  { href: "#devoluciones", label: "Devoluciones" },
  { href: "#transportistas", label: "Transportistas" },
];

/**
 * Indica si un elemento del menú corresponde a la página actual.
 *
 * Los enlaces de relleno (`#...`) nunca están activos. "/" solo coincide con
 * la ruta exacta; el resto, también con sus subrutas.
 *
 * @param pathname Ruta actual, por ejemplo `/envios`.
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
 * @param pathname Ruta actual, por ejemplo `/envios`.
 */
export function getPageTitle(pathname: string): string {
  return NAV_ITEMS.find((item) => isCurrentPath(pathname, item.href))?.label ?? "Resumen";
}
