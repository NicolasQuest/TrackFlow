import Logo from "@/components/Logo";
import SidebarNav from "@/components/SidebarNav";

/**
 * Menú lateral del panel: logo y navegación principal.
 *
 * Es un componente de servidor (la navegación, que marca la sección activa,
 * es un componente de cliente: `SidebarNav`). Se oculta en pantallas pequeñas.
 */
export default function Sidebar() {
  return (
    <aside className="hidden w-60 shrink-0 flex-col bg-background text-foreground md:flex">
      <div className="flex h-16 items-center px-6">
        <Logo size="md" />
      </div>

      <SidebarNav />
    </aside>
  );
}
