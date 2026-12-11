import Image from "next/image";
import MobileNav from "@/components/MobileNav";

/**
 * Barra superior del panel: en móvil muestra el logo (el menú lateral está
 * oculto), junto al título de la página y al usuario.
 *
 * Es un componente de servidor.
 */
export default function Topbar() {
  return (
    <header className="relative flex h-16 items-center justify-between border-b border-ink/10 bg-paper px-6">
      <div className="flex items-center gap-3">
        <MobileNav />
        <Image
          src="/images/logo-icono.webp"
          alt=""
          width={117}
          height={88}
          className="h-8 w-auto md:hidden"
        />
        <h1 className="font-serif text-2xl text-ink">Resumen</h1>
      </div>

      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-accent text-sm font-medium text-accent-foreground"
        >
          TF
        </span>
      </div>
    </header>
  );
}
