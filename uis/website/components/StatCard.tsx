import Card from "./Card";

/** Propiedades de una tarjeta de cifra. */
type StatCardProps = {
  /** Cifra ya formateada para mostrar (por ejemplo, "500.000" o "92,3 %"). */
  value: string;
  /** Qué significa la cifra (por ejemplo, "Envíos gestionados"). */
  label: string;
};

/**
 * Tarjeta con una cifra destacada y su etiqueta.
 *
 * Es un componente de presentación: solo recibe datos por props.
 */
export default function StatCard({ value, label }: StatCardProps) {
  return (
    <Card as="article">
      <p className="font-serif text-4xl text-accent">{value}</p>
      <p className="mt-2 text-ink/80">{label}</p>
    </Card>
  );
}