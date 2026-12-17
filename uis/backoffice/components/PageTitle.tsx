"use client";

import { usePathname } from "next/navigation";
import { getPageTitle } from "@/lib/navigation";

/**
 * Título de la barra superior según la página actual.
 *
 * Es un componente de cliente porque lee la ruta (`usePathname`); la barra
 * superior es compartida por todas las páginas del panel.
 */
export default function PageTitle() {
  const pathname = usePathname();
  return <h1 className="font-serif text-2xl text-ink">{getPageTitle(pathname)}</h1>;
}
