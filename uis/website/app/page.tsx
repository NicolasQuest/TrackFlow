import Hero from "@/components/Hero";
import Services from "@/components/Services";

/**
 * Página de inicio del sitio corporativo: sección principal y servicios.
 */
export default function Home() {
  return (
    <main className="flex-1">
      <Hero />
      <Services />
    </main>
  );
}
