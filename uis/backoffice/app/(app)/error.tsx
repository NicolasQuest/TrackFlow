"use client";

import Card from "@/components/Card";
import { captureError } from "@/services/captureError";
import { useEffect } from "react";

/**
 * Aviso que sustituye a la página cuando un componente falla al pintarse.
 *
 * Registra el error con `captureError` (que limpia el mensaje y frena los
 * repetidos) y ofrece reintentar. El menú y la barra superior siguen visibles.
 */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    void captureError(error);
  }, [error]);

  return (
    <main className="flex flex-col gap-6 p-6">
      <Card id="page-error">
        <h2 className="font-serif text-2xl text-ink">Algo ha fallado</h2>
        <p role="alert" className="mt-2 text-sm text-ink/70">
          No se pudo mostrar esta página. Inténtalo de nuevo.
        </p>
        <button
          type="button"
          onClick={() => retry()}
          className="mt-4 cursor-pointer text-sm text-ink underline focus-visible:outline-2 focus-visible:outline-accent"
        >
          Reintentar
        </button>
      </Card>
    </main>
  );
}
