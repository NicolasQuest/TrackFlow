import type { ReactNode } from "react";

/** Propiedades de la tarjeta base. */
type CardProps = {
  /** Etiqueta HTML del contenedor. Por defecto, `section`. */
  as?: "article" | "section";
  /** Relleno interior: `md` (p-6) o `lg` (p-8). Por defecto, `md`. */
  padding?: "md" | "lg";
  /** Identificador opcional, por ejemplo para enlaces ancla. */
  id?: string;
  /** Contenido de la tarjeta. */
  children: ReactNode;
};

/** Clases de relleno según la variante. */
const PADDING = { md: "p-6", lg: "p-8" } as const;

/**
 * Contenedor visual común de las tarjetas: esquinas redondeadas, borde fino y
 * fondo blanco.
 *
 * Centraliza un estilo que antes se repetía en varios componentes.
 */
export default function Card({
  as: Tag = "section",
  padding = "md",
  id,
  children,
}: CardProps) {
  return (
    <Tag
      id={id}
      className={`rounded-2xl border border-ink/10 bg-white ${PADDING[padding]}`}
    >
      {children}
    </Tag>
  );
}
