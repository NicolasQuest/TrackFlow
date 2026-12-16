/** Propiedades del botón de hamburguesa. */
type HamburgerButtonProps = {
  /** Si el menú está abierto: muestra una cruz y ajusta la accesibilidad. */
  isOpen: boolean;
  /** Alterna el menú entre abierto y cerrado. */
  toggle: () => void;
  /** Id del panel que controla el botón, para `aria-controls`. */
  controls: string;
  /** Clases de tamaño del botón. Por defecto, `h-11 w-11`. */
  sizeClassName?: string;
};

/**
 * Botón que abre y cierra un menú desplegable.
 *
 * Muestra tres rayas cuando el menú está cerrado y una cruz cuando está
 * abierto, e informa del estado a los lectores de pantalla con `aria-label`,
 * `aria-expanded` y `aria-controls`. El icono es decorativo (`aria-hidden`).
 */
export default function HamburgerButton({
  isOpen,
  toggle,
  controls,
  sizeClassName = "h-11 w-11",
}: HamburgerButtonProps) {
  return (
    <button
      type="button"
      aria-label={isOpen ? "Cerrar menú" : "Abrir menú"}
      aria-expanded={isOpen}
      aria-controls={controls}
      onClick={toggle}
      className={`flex items-center justify-center rounded-full text-ink ${sizeClassName}`}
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
        {isOpen ? (
          <path d="M6 6l12 12M18 6L6 18" />
        ) : (
          <path d="M4 7h16M4 12h16M4 17h16" />
        )}
      </svg>
    </button>
  );
}
