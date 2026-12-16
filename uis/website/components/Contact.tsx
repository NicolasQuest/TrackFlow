import Card from "@/components/Card";

/**
 * Correo de contacto. Es una dirección de ejemplo (dominio `.example`, reservado
 * para pruebas): sustitúyela por la real antes de publicar.
 */
const CONTACT_EMAIL = "demo@trackflow.example";

/** Enlace `mailto:` con el asunto ya rellenado. */
const MAILTO = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
  "Solicitud de demo de TrackFlow",
)}`;

/** Oficinas y almacenes de TrackFlow. */
const OFFICES = [
  { city: "Los Ángeles", country: "Estados Unidos" },
  { city: "Zaragoza", country: "España" },
] as const;

/**
 * Sección de contacto: las dos sedes y un enlace para escribir por correo.
 * Su identificador `contacto` es el destino de la navegación y de los botones
 * «Solicitar demo».
 *
 * Es un componente de servidor: no usa estado ni datos de la API. Se envía ya
 * renderizado en el HTML, por eso no se carga de forma diferida.
 */
export default function Contact() {
  return (
    <section id="contacto" className="bg-paper text-ink">
      <div className="mx-auto w-full max-w-6xl px-6 py-16 md:py-24">
        <h2 className="font-serif text-3xl md:text-4xl">Hablemos</h2>
        <p className="mt-4 max-w-2xl text-ink/80">
          Cuéntanos qué vendes y desde dónde, y te enseñamos cómo TrackFlow
          puede encargarse de la logística.
        </p>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {OFFICES.map((office) => (
            <Card key={office.city} as="article" padding="lg">
              <h3 className="font-serif text-2xl">{office.city}</h3>
              <p className="mt-2 text-ink/80">{office.country}</p>
            </Card>
          ))}
        </div>

        <a
          href={MAILTO}
          className="mt-8 inline-block rounded-full bg-accent px-8 py-3 font-medium text-accent-foreground hover:opacity-90"
        >
          Escríbenos a {CONTACT_EMAIL}
        </a>
      </div>
    </section>
  );
}
