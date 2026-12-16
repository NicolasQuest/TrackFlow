/** Propiedades del indicador de carga. */
type SpinnerProps = {
  /** Texto para lectores de pantalla. Por defecto, "Cargando". */
  label?: string;
};

/**
 * Indicador de carga circular.
 *
 * Es un componente de presentación: se muestra mientras una petición está en
 * curso (`isLoading` de `useApi`). El texto es solo para lectores de pantalla.
 * Toma el color del texto de la sección (`currentColor`), así se ve igual
 * sobre fondos claros y oscuros.
 */
export default function Spinner({ label = "Cargando" }: SpinnerProps) {
  return (
    <div role="status" className="flex items-center justify-center p-6">
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-current/20 border-t-current" />
      <span className="sr-only">{label}</span>
    </div>
  );
}
