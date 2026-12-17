import LoginForm from "./LoginForm";

/**
* Página de login: renderiza el formulario fuera del layout de la app
 */
export default function Dashboard() {
  return (
    <main className="flex min-h-full items-center justify-center bg-paper p-6">
        <LoginForm />
    </main>
  );
}
