---
name: eslint
scope: file-pattern
pattern: "**/*.{ts,tsx,js,jsx}"
---

# ESLint — alcance y expectativas

## Cuándo aplica
Esta regla se activa al crear o modificar cualquier archivo `.ts/.tsx/.js/.jsx` del repositorio — no está restringida a `uis/` por ruta. Hoy eso incluye `packages/shared/types/index.ts` y, cuando se creen, `uis/website` y `uis/backoffice`. `services/` queda afuera porque ahí no hay (ni se espera que haya) JS/TS mientras el backend recomendado siga siendo FastAPI/Python (ver `memory-bank/techContext.md`), no porque la regla lo excluya por carpeta.

## Qué exige
- Configuración: `eslint.config.mjs` en la raíz del monorepo (ESLint 10, flat config). Se usa `.mjs` y no `.mts` a propósito: el config no tiene sintaxis de TypeScript real, y en `.mjs` Node lo carga nativo sin depender de `jiti`.
- Entorno: `browser` — el código de `uis/*` corre en el navegador, no en Node.
- Plugins activos: `typescript-eslint` (`recommended`) y `@eslint-react/eslint-plugin` (`recommended-typescript`).
- Antes de commitear cualquier archivo bajo `uis/`, ejecutar `npx eslint <archivo o paquete>` y resolver los errores. No commitear con errores de lint sin confirmar explícitamente con el usuario por qué se omite.

## Fuente
`eslint.config.mjs` (raíz), `package.json` (raíz). Verificado con `npx eslint .` el 2026-12-01: corre sin errores (exit code 0), sin necesidad de `jiti`.
