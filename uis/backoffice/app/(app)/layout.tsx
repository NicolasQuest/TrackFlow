import Sidebar from "@/components/Sidebar";
import Telemetry from "@/components/Telemetry";
import Topbar from "@/components/Topbar";
import { cookies } from "next/headers";
import { getSessionInfo, SESSION_COOKIE } from "@/lib/session";

/**
 * Estructura del panel con sesión: menú lateral, barra superior y, a su
 * derecha, el contenido de cada página. Las páginas de `(auth)` (login) no
 * la usan.
 *
 * Es un componente de servidor.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const session = token ? getSessionInfo(token) : null;

  return (
    <>
      <Telemetry session={session} />
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        {children}
      </div>
    </>
  );
}