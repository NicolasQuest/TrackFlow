# Contexto técnico — TrackFlow

## Estado comprobado del repositorio

Este repositorio parte de una plantilla de monorepo. El `README.md` raíz indica que actualmente contiene estructura y documentación base, pero no aplicaciones ejecutables ni scripts globales. No hay configuración de workspace en la raíz, manifiestos de frontend/backend, Docker Compose, Dockerfiles, ni workflows de CI en `.github/workflows/`.

El `package.json` raíz ahora incluye ESLint como herramienta de desarrollo (`eslint` `^10.16.0`) junto con `globals` (`^17.15.0`), `typescript-eslint` (`^8.74.0`) y `@eslint-react/eslint-plugin` (`^5.30.7`). La configuración raíz `eslint.config.mjs` usa la configuración plana de ESLint: aplica globals de navegador a archivos JS/JSX/TS/TSX, y activa las configuraciones recomendadas de `typescript-eslint` y del plugin ESLint React.

La instalación de ESLint es una herramienta de linting del repositorio; no implica que haya una aplicación frontend/backend implementada ni determina por sí sola el stack de producto. El `package.json` raíz no declara actualmente un script `lint`; el script `test` presente es el placeholder de npm que falla intencionalmente. El paquete `packages/shared/package.json` declara `@repo/shared-types`, versión `0.0.1`, con `main` y `types` apuntando a `index.ts`, y sin scripts. Existe además `packages/shared/types/index.ts`. Esto no permite inferir un framework, runtime de aplicación ni sistema de build.

Otros elementos técnicos visibles son `.devcontainer/devcontainer.json`, el archivo raíz `.gitignore` (vacío) y `agents/_template/agent.py`. No se encontraron manifiestos Python de dependencias (`pyproject.toml`, `requirements*.txt`) ni configuración de build/CI. El script existente `skills/data-analysis/scripts/pandas_clean.py` es parte de una skill, no prueba de un backend implementado.

## Destino del código de producto

Documentado en el `README.md` raíz (secciones `uis/ — user interfaces` y `services/ — centralized company API`), `uis/README.md` y `services/README.md`:

- `uis/website/`: sitio público de TrackFlow. La ruta prevista es la indicada por las instrucciones del encargo; el contenido y marca deben alinearse con el briefing de TrackFlow.
- `uis/backoffice/`: frontend de la aplicación interna, con propósito separado del sitio público. La guía de `uis/` lo señala como lugar de capacidades internas, como operaciones y gestión.
- `services/`: servicios backend de la compañía. El README raíz recomienda una API centralizada FastAPI con routers/módulos por dominio y extraer workers solo cuando realmente necesiten ejecutarse por separado. Esto es una recomendación de la plantilla, no una implementación detectada en el repo.

Los README de `uis/` y `services/` indican que cada aplicación/servicio que se añada debe incluir documentación técnica y funcional, incluyendo tecnología usada y cómo ejecutarlo. Actualmente `uis/` y `services/` solo contienen sus README de orientación; no existen las carpetas `website`, `backoffice` ni una aplicación de servicio.

## Restricciones para futuras decisiones

- No declarar un stack de frontend o de servicios como existente hasta comprobarlo en los manifiestos y configuración de la aplicación correspondiente.
- No tratar `@repo/shared-types` como workspace: el repositorio no configura workspaces en raíz.
- Mantener las interfaces bajo `uis/` y APIs/workers bajo `services/`; no crear un árbol paralelo de producto.
- Diferenciar hechos presentes de las recomendaciones de la plantilla. El README raíz describe FastAPI como backend centralizado recomendado, no como tecnología ya instalada.

## Fuentes

`README.md` (estado de plantilla, organización y rutas previstas de las aplicaciones en `uis/` y `services/`), `uis/README.md`, `services/README.md`, `package.json`, `eslint.config.mjs`, `packages/shared/package.json`, `packages/shared/types/index.ts`, `.devcontainer/devcontainer.json` y el inventario actual de archivos versionados/no ocultos del repositorio.