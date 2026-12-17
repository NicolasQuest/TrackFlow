import type { ShipmentSortKey } from "@/lib/models";

/** Opciones del desplegable de orden, con el texto que ve el usuario. */
const SORT_OPTIONS: ReadonlyArray<{ value: ShipmentSortKey; label: string }> = [
  { value: "recent", label: "Más recientes" },
  { value: "weight", label: "Mayor peso" },
  { value: "destination", label: "Destino (A-Z)" },
];

/** Clases comunes a los tres controles de la barra. */
const CONTROL_CLASSES =
  "w-full rounded-lg border border-ink/10 bg-white px-3 py-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-accent";

/** Propiedades de la barra de búsqueda, filtro y orden. */
type ShipmentsToolbarProps = {
  /** Texto de búsqueda actual. */
  query: string;
  /** Se llama con el nuevo texto cada vez que el usuario escribe. */
  onQueryChange: (value: string) => void;
  /** Transportista elegido; la cadena vacía significa «todos». */
  carrier: string;
  /** Se llama con el transportista elegido (`""` para todos). */
  onCarrierChange: (value: string) => void;
  /** Transportistas disponibles; salen de los propios datos. */
  carriers: readonly string[];
  /** Criterio de orden actual. */
  sortKey: ShipmentSortKey;
  /** Se llama con el criterio de orden elegido. */
  onSortChange: (value: ShipmentSortKey) => void;
};

/**
 * Barra de búsqueda, filtro por transportista y orden para la tabla de envíos.
 *
 * Es un componente controlado y de presentación: no guarda estado, recibe los
 * valores por props y avisa de los cambios con funciones. El estado y el
 * cálculo de las filas visibles viven en `ShipmentsSection`.
 */
export default function ShipmentsToolbar({
  query,
  onQueryChange,
  carrier,
  onCarrierChange,
  carriers,
  sortKey,
  onSortChange,
}: ShipmentsToolbarProps) {
  return (
    <div className="mt-4 flex flex-col gap-3 md:flex-row">
      <div className="md:flex-1">
        <label htmlFor="shipments-search" className="sr-only">
          Buscar envíos
        </label>
        <input
          id="shipments-search"
          type="search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Buscar por envío, destino o transportista"
          className={CONTROL_CLASSES}
        />
      </div>

      <div className="md:w-56">
        <label htmlFor="shipments-carrier" className="sr-only">
          Filtrar por transportista
        </label>
        <select
          id="shipments-carrier"
          value={carrier}
          onChange={(e) => onCarrierChange(e.target.value)}
          className={CONTROL_CLASSES}
        >
          <option value="">Todos los transportistas</option>
          {carriers.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </div>

      <div className="md:w-48">
        <label htmlFor="shipments-sort" className="sr-only">
          Ordenar envíos
        </label>
        <select
          id="shipments-sort"
          value={sortKey}
          onChange={(e) => onSortChange(e.target.value as ShipmentSortKey)}
          className={CONTROL_CLASSES}
        >
          {SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
