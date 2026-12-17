import Sidebar from "@/components/Sidebar";
import Topbar from "@/components/Topbar";

/**
 * Estructura del panel con sesión: menú lateral, barra superior y, a su
 * derecha, el contenido de cada página. Las páginas de `(auth)` (login) no
 * la usan.
 *
 * Es un componente de servidor.
 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        {children}
      </div>
    </>
  );
}