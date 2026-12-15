import Link from "next/link";
import Logo from "@/components/Logo";
import { LazyMobileMenu } from "@/components/lazy";
import { NAV_LINKS } from "@/lib/navigation";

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
        <Link href="/" className="text-ink">
          <Logo size="lg" />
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

        <LazyMobileMenu links={NAV_LINKS} />
      </div>
    </header>
  );
}
