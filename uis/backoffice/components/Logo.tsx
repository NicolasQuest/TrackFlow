import Image from "next/image";

/** Propiedades del logo. */
type LogoProps = {
  /** Tamaño: `sm` (icono h-8), `md` (h-9) o `lg` (h-11). Por defecto, `md`. */
  size?: "sm" | "md" | "lg";
  /** Si es `false`, muestra solo el icono. Por defecto, `true`. */
  showText?: boolean;
  /** Clases extra para el contenedor, por ejemplo para ocultarlo por ancho. */
  className?: string;
};

/** Clases del icono y del texto según el tamaño. */
const SIZES = {
  sm: { icon: "h-8", text: "text-lg" },
  md: { icon: "h-9", text: "text-xl" },
  lg: { icon: "h-11", text: "text-2xl" },
} as const;

/**
 * Marca de TrackFlow: icono y, opcionalmente, el nombre en tipografía serif.
 *
 * El color del texto se hereda del elemento padre. El icono es decorativo
 * (`alt` vacío) porque el nombre ya aparece como texto.
 */
export default function Logo({
  size = "md",
  showText = true,
  className = "",
}: LogoProps) {
  const { icon, text } = SIZES[size];

  return (
    <span className={`flex items-center gap-3 ${className}`}>
      <Image
        src="/images/logo-icono.webp"
        alt=""
        width={117}
        height={88}
        loading="eager"
        className={`${icon} w-auto`}
      />
      {showText && <span className={`font-serif ${text}`}>TrackFlow</span>}
    </span>
  );
}
