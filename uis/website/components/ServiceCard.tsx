import Card from "@/components/Card";
import type { Service } from "@/lib/models";

/**
 * Tarjeta con el nombre y la descripción de un servicio de TrackFlow.
 *
 * Es un componente de presentación: solo recibe datos por props.
 */
export default function ServiceCard({
  number,
  title,
  description,
}: Service) {
  return (
    <Card as="article" padding="lg">
      <span className="font-serif text-3xl text-accent">{number}</span>
      <h3 className="mt-4 font-serif text-2xl">{title}</h3>
      <p className="mt-3 text-ink/80">{description}</p>
    </Card>
  );
}
