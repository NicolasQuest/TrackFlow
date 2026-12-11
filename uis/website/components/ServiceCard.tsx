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
    <article className="rounded-2xl border border-ink/10 bg-white p-8">
      <span className="font-serif text-3xl text-accent">{number}</span>
      <h3 className="mt-4 font-serif text-2xl">{title}</h3>
      <p className="mt-3 text-ink/80">{description}</p>
    </article>
  );
}
