import Image from "next/image";
import Link from "next/link";

/**
 * Sección principal de la página de inicio: propuesta de valor, llamada a la
 * acción e imagen de marca.
 *
 * Es un componente de servidor. La imagen es el elemento más grande visible
 * al cargar (candidato a LCP), por eso se carga con prioridad y con ancho y
 * alto definidos para evitar saltos de diseño.
 */
export default function Hero() {
  return (
    <section className="bg-background text-foreground">
      <div className="mx-auto grid w-full max-w-6xl items-center gap-8 px-6 py-10 md:grid-cols-2 md:gap-12 md:py-24">
        <div>
          <h1 className="font-serif text-4xl leading-tight md:text-5xl">
            Logística de última milla para marcas de e-commerce
          </h1>

          <p className="mt-6 text-lg text-foreground/85">
            TrackFlow almacena tu inventario, prepara y empaqueta los pedidos,
            los envía a través de una red de transportistas y gestiona las
            devoluciones. Toda la operación logística, desde que se hace el
            pedido hasta que se entrega o se devuelve, en un único socio.
          </p>

          <p className="mt-4 hidden text-foreground/70 md:block">
            Fundada en 2009 en Los Ángeles, opera en Estados Unidos y España
            con almacenes en Los Ángeles y Zaragoza.
          </p>

          <Link
            href="#contacto"
            className="mt-6 inline-block md:mt-8 rounded-full bg-accent px-8 py-3 font-medium text-accent-foreground hover:opacity-90"
          >
            Solicitar demo
          </Link>
        </div>

        <Image
          src="/images/hero.webp"
          alt="Cajas avanzando sobre cintas doradas con el nombre TrackFlow"
          width={960}
          height={960}
          sizes="(min-width: 768px) 560px, (min-width: 427px) 320px, 75vw"
          loading="eager"
          fetchPriority="high"
          className="mx-auto h-auto w-3/4 max-w-xs rounded-2xl md:w-full md:max-w-none"
        />
      </div>
    </section>
  );
}
