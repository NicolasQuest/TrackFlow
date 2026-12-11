import Image from "next/image";
import Link from "next/link";
import MobileMenu from "@/components/MobileMenu";

/**
 * Enlaces de la navegación principal. Por ahora son de relleno (mockup): las
 * secciones de destino se añadirán más adelante.
 */
const NAV_LINKS = [
  { href: "#servicios", label: "Servicios" },
  { href: "#cifras", label: "Cifras" },
  { href: "#contacto", label: "Contacto" },
] as const;

/**
 * Cabecera del sitio: logo (icono y nombre), navegación por secciones y
 * llamada a la acción.
 *
 * Es un componente de servidor: no usa estado ni efectos. En pantallas
 * pequeñas la navegación y el botón pasan a un menú desplegable.
 */
export default function Header() {
  return (
    <header className="relative border-b border-ink/10 bg-paper">
      <div className="mx-auto flex h-20 w-full max-w-6xl items-center justify-between px-6">
        <Link href="/" className="flex items-center gap-3">
          <Image
            src="/images/logo-icono.webp"
            alt=""
            width={117}
            height={88}
            loading="eager"
            className="h-11 w-auto"
          />
          <span className="font-serif text-2xl text-ink">TrackFlow</span>
        </Link>

        <nav aria-label="Principal" className="hidden items-center gap-8 md:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm text-ink hover:underline"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <Link
          href="#contacto"
          className="hidden rounded-full bg-accent px-6 py-3 text-sm font-medium text-accent-foreground hover:opacity-90 md:inline-block"
        >
          Solicitar demo
        </Link>

        <MobileMenu links={NAV_LINKS} />
      </div>
    </header>
  );
}
