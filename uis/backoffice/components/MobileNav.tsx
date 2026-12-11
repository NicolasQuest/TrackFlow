"use client";

import Link from "next/link";
import { useState } from "react";
import { NAV_ITEMS } from "@/lib/navigation";

/**
 * Menú desplegable del panel para pantallas pequeñas (se oculta desde `md`,
 * donde aparece el menú lateral).
 *
 * El panel se pega al borde inferior de la barra superior, que debe tener
 * `position: relative`. Es un componente de cliente porque guarda el estado
 * abierto/cerrado.
 */
export default function MobileNav() {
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
        className="flex h-10 w-10 items-center justify-center rounded-full text-ink"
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
          className="absolute inset-x-0 top-full z-10 flex flex-col gap-1 bg-background px-3 py-3 text-foreground"
        >
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              onClick={close}
              aria-current={item.current ? "page" : undefined}
              className={`rounded-lg px-3 py-3 ${
                item.current ? "bg-surface text-accent" : "text-foreground/80"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
