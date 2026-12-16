"use client";

import Link from "next/link";
import type { NavLink } from "@/lib/models";
import { useDisclosure } from "../hooks/useDisclosure";
import HamburgerButton from "./HamburgerButton";

/** Id del panel desplegable, enlazado con `aria-controls` del botón. */
const MENU_ID = "menu-movil";

/** Propiedades del menú móvil. */
type MobileMenuProps = {
  /** Enlaces de navegación que se muestran en el panel desplegable. */
  links: readonly NavLink[];
};

/**
 * Menú desplegable para pantallas pequeñas (se oculta desde `md`).
 *
 * Muestra un botón de hamburguesa que abre y cierra un panel con los enlaces
 * de navegación y la llamada a la acción. Es un componente de cliente porque
 * guarda el estado abierto/cerrado.
 */
export default function MobileMenu({ links }: MobileMenuProps) {
  const { isOpen, close, toggle } = useDisclosure();

  return (
    <div className="md:hidden">
      <HamburgerButton isOpen={isOpen} toggle={toggle} controls={MENU_ID} />

      {isOpen && (
        <nav
          id={MENU_ID}
          aria-label="Principal"
          className="absolute inset-x-0 top-full z-10 flex flex-col gap-1 border-b border-ink/10 bg-paper px-6 pb-6 pt-2"
        >
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={close}
              className="py-3 text-lg text-ink"
            >
              {link.label}
            </Link>
          ))}
          <Link
            href="#contacto"
            onClick={close}
            className="mt-3 rounded-full bg-accent px-6 py-3 text-center font-medium text-accent-foreground"
          >
            Solicitar demo
          </Link>
        </nav>
      )}
    </div>
  );
}
