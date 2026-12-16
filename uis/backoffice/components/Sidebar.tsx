import Link from "next/link";
import Logo from "@/components/Logo";
import { NAV_ITEMS } from "@/lib/navigation";

/**
 * Menú lateral del panel: logo y navegación principal.
 *
 * Es un componente de servidor. Se oculta en pantallas pequeñas.
 */
export default function Sidebar() {
  return (
    <aside className="hidden w-60 shrink-0 flex-col bg-background text-foreground md:flex">
      <div className="flex h-16 items-center px-6">
        <Logo size="md" />
      </div>

      <nav aria-label="Principal" className="mt-4 flex flex-col gap-1 px-3">
        {NAV_ITEMS.map((item) => (
          <Link
            key={item.label}
            href={item.href}
            aria-current={item.current ? "page" : undefined}
            className={`rounded-lg px-3 py-2 text-sm ${
              item.current
                ? "bg-surface text-accent"
                : "text-foreground/80 hover:bg-surface"
            }`}
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </aside>
  );
}
