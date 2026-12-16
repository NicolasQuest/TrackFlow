import Contact from "@/components/Contact";
import Hero from "@/components/Hero";
import Services from "@/components/Services";
import { LazyStats } from "@/components/lazy";

/**
 * Página de inicio del sitio corporativo: sección principal, servicios, cifras y contacto.
 */
export default function Home() {
  return (
    <main className="flex-1">
      <Hero />
      <Services />
      <LazyStats />
      <Contact />
    </main>
  );
}
