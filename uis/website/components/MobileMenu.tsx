"use client";

import Link from "next/link";
import { useState } from "react";
import type { NavLink } from "@/lib/models";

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
  const [open, setOpen] = useState(false);

  /** Cierra el panel; se usa al pulsar cualquier enlace. */
  const close = () => setOpen(false);

  return (
    <div className="md:hidden">
      <button
        type="button"
        aria-label={open ? "Cerrar menú" : "Abrir menú"}
        aria-expanded={open}
        aria-controls="menu-movil"
        onClick={() => setOpen((value) => !value)}
        className="flex h-11 w-11 items-center justify-center rounded-full text-ink"
      >
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          {open ? (
            <path d="M6 6l12 12M18 6L6 18" />
          ) : (
            <path d="M4 7h16M4 12h16M4 17h16" />
          )}
        </svg>
      </button>

      {open && (
        <nav
          id="menu-movil"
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
