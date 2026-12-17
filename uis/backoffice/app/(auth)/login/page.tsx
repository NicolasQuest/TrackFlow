import Logo from "@/components/Logo";
import LoginForm from "./LoginForm";

export const metadata = { title: "TrackFlow Backoffice | Acceso" };

/**
 * Página de login del backoffice: marca y formulario centrados sobre el fondo
 * oscuro de la marca, fuera del layout de la app (sin menú ni barra superior).
 *
 * Es un componente de servidor.
 */
export default function LoginPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 bg-background p-6 text-foreground">
      <div className="flex flex-col items-center gap-2">
        <Logo size="lg" />
        <p className="text-sm uppercase tracking-widest text-foreground/70">
          Backoffice
        </p>
      </div>
      <LoginForm />
    </main>
  );
}
