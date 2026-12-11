import { formatDecimal } from "@/lib/format";
import type { Shipment, ShipmentStatus } from "@/lib/models";

/** Clases de color de la etiqueta según el estado del envío. */
const STATUS_STYLES: Record<ShipmentStatus, string> = {
  "En tránsito": "bg-accent/20 text-ink",
  Entregado: "bg-emerald-100 text-emerald-900",
  Incidencia: "bg-red-100 text-red-900",
  "En almacén": "bg-ink/10 text-ink",
};

/** Propiedades de la tabla de envíos. */
type ShipmentsTableProps = {
  /** Envíos que se mostrarán, uno por fila. */
  shipments: readonly Shipment[];
};

/**
 * Tabla con los últimos envíos. En pantallas estrechas hace scroll
 * horizontal dentro de su contenedor para no desbordar la página.
 */
export default function ShipmentsTable({ shipments }: ShipmentsTableProps) {
  return (
    <section
      id="envios"
      className="rounded-2xl border border-ink/10 bg-white p-6"
    >
      <h2 className="font-serif text-2xl text-ink">Últimos envíos</h2>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left md:min-w-[640px] text-sm text-ink">
          <thead>
            <tr className="border-b border-ink/10 text-ink/70">
              <th scope="col" className="py-2 pr-4 font-medium">Envío</th>
              <th scope="col" className="hidden py-2 pr-4 font-medium md:table-cell">Marca</th>
              <th scope="col" className="hidden py-2 pr-4 font-medium md:table-cell">Transportista</th>
              <th scope="col" className="hidden py-2 pr-4 font-medium md:table-cell">Destino</th>
              <th scope="col" className="py-2 pr-4 font-medium">Estado</th>
              <th scope="col" className="py-2 text-right font-medium">Peso (kg)</th>
            </tr>
          </thead>
          <tbody>
            {shipments.map((shipment) => (
              <tr key={shipment.id} className="border-b border-ink/5 last:border-0">
                <td className="py-3 pr-4 font-medium">
                  {shipment.id}
                  <span className="block text-xs font-normal text-ink/70 md:hidden">
                    {shipment.brand} · {shipment.carrier}
                  </span>
                </td>
                <td className="hidden py-3 pr-4 md:table-cell">{shipment.brand}</td>
                <td className="hidden py-3 pr-4 md:table-cell">{shipment.carrier}</td>
                <td className="hidden py-3 pr-4 md:table-cell">{shipment.destination}</td>
                <td className="py-3 pr-4">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-medium ${STATUS_STYLES[shipment.status]}`}
                  >
                    {shipment.status}
                  </span>
                </td>
                <td className="py-3 text-right">
                  {formatDecimal(shipment.weightKg)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
