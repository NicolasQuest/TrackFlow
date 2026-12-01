# Progreso del proyecto

## Estado del repositorio

El repositorio está en fase de plantilla/arranque. El README raíz declara que no incluye aplicaciones ejecutables ni scripts globales. En `uis/` y `services/` solo están los README de orientación; las aplicaciones `uis/website`, `uis/backoffice` y el servicio backend aún no están creados. El único paquete con manifiesto es `packages/shared` (`@repo/shared-types`), sin scripts declarados.

## Trabajo registrado en este banco de memoria

- Se sintetizó el contexto de negocio de TrackFlow desde la sección «BRIEFING: Bienvenido a TrackFlow» de `BRIEFING.md`.
- Se revisaron los README raíz y de `uis/` y `services/` para registrar las ubicaciones de producto que prescribe la plantilla.
- Se inventariaron manifests, carpetas y configuraciones técnicas visibles; no se encontró stack de aplicaciones implementado ni configuración de build/CI.

## Próximos pasos

1. Al iniciar cada aplicación, crearla en su ubicación prevista (`uis/website`, `uis/backoffice` o `services/`) y documentar en su README la finalidad, tecnología y pasos de ejecución, como recomiendan los README de las carpetas.
2. Antes de documentar o adoptar cualquier stack concreto, verificar los manifiestos y configuraciones reales de esa aplicación; el estado actual no permite afirmar que FastAPI, un framework frontend, un gestor de paquetes o un runner estén configurados.
3. Actualizar este archivo cuando se añadan aplicaciones, decisiones arquitectónicas justificadas, funcionalidades, problemas o hitos verificables. La fuente de negocio es el briefing TrackFlow de `BRIEFING.md`.

## Evidencia consultada

`README.md`, `BRIEFING.md`, `uis/README.md`, `services/README.md`, `packages/shared/package.json` y el inventario de archivos del repositorio al crear este documento.