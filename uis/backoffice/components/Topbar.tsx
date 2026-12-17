import Logo from "@/components/Logo";
import { LazyMobileNav } from "@/components/lazy";
import PageTitle from "@/components/PageTitle";
import { logout } from "@/app/actions/auth";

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
        <LazyMobileNav />
        <Logo size="sm" showText={false} className="md:hidden" />
        <PageTitle />
      </div>

      <div className="flex items-center gap-3">
        <form action={logout}>
          <button type="submit" className="cursor-pointer text-sm text-ink/70">
            Salir
          </button>
        </form>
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
