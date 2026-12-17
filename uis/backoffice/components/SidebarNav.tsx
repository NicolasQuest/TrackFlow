"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS, isCurrentPath } from "@/lib/navigation";

/**
 * Navegación principal del menú lateral.
 *
 * Es un componente de cliente porque necesita la ruta actual (`usePathname`)
 * para marcar la sección activa. El resto del menú lateral sigue siendo de
 * servidor.
 */
export default function SidebarNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Principal" className="mt-4 flex flex-col gap-1 px-3">
      {NAV_ITEMS.map((item) => {
        const current = isCurrentPath(pathname, item.href);
        return (
          <Link
            key={item.label}
            href={item.href}
            aria-current={current ? "page" : undefined}
            className={`rounded-lg px-3 py-2 text-sm ${
              current
                ? "bg-surface text-accent"
                : "text-foreground/80 hover:bg-surface"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
