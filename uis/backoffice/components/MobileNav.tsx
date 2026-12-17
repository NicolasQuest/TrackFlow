"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS, isCurrentPath } from "@/lib/navigation";
import { useDisclosure } from "../hooks/useDisclosure";
import HamburgerButton from "./HamburgerButton";

/** Id del panel desplegable, enlazado con `aria-controls` del botón. */
const MENU_ID = "mobile-menu";

/**
 * Menú desplegable del panel para pantallas pequeñas (se oculta desde `md`,
 * donde aparece el menú lateral).
 *
 * El panel se pega al borde inferior de la barra superior, que debe tener
 * `position: relative`. Es un componente de cliente porque guarda el estado
 * abierto/cerrado.
 */
export default function MobileNav() {
  const { isOpen, close, toggle } = useDisclosure();
  const pathname = usePathname();

  return (
    <div className="md:hidden">
      <HamburgerButton
        isOpen={isOpen}
        toggle={toggle}
        controls={MENU_ID}
        sizeClassName="h-10 w-10"
      />

      {isOpen && (
        <nav
          id={MENU_ID}
          aria-label="Principal"
          className="absolute inset-x-0 top-full z-10 flex flex-col gap-1 bg-background px-3 py-3 text-foreground"
        >
          {NAV_ITEMS.map((item) => {
            const current = isCurrentPath(pathname, item.href);
            return (
              <Link
                key={item.label}
                href={item.href}
                onClick={close}
                aria-current={current ? "page" : undefined}
                className={`rounded-lg px-3 py-3 ${
                  current ? "bg-surface text-accent" : "text-foreground/80"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}
