import { useEffect, useState } from "react";

/**
 * Hook genérico para pedir datos a la API desde un Client Component.
 *
 * Lanza `fetcher` al montar el componente y cada vez que cambie alguna
 * dependencia de `deps`. Si llega una respuesta de una petición ya obsoleta
 * (porque las dependencias cambiaron o el componente se desmontó), se ignora.
 *
 * @param fetcher Función que pide los datos y devuelve una promesa.
 * @param deps Valores de los que depende `fetcher`; al cambiar, se vuelve a pedir.
 * @returns El dato, el error (si lo hubo) y si la petición está en curso.
 */
export function useApi<T>(fetcher: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    // Se reinicia el estado al cambiar las dependencias (p. ej. otra marca).
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reinicio intencionado antes de cada petición
    setIsLoading(true);
    setError(null);

    fetcher()
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((err) => {
        if (!cancelled) setError(err);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // `deps` lo decide quien usa el hook, así que el linter no puede verificarlo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, error, isLoading };
}
