# Instrucciones para agentes — TrackFlow

## Inicio de sesión obligatorio

Antes de tocar cualquier archivo del repositorio, lee estos documentos en el orden indicado:

1. `memory-bank/projectbrief.md`
2. `memory-bank/techContext.md`
3. `memory-bank/progress.md`

Son el contexto persistente del proyecto. No empieces cambios hasta haberlos leído.

## Antes de cada commit

Completa los cuatro pasos siguientes antes de crear un commit:

1. **Validación disponible:** ejecuta lint, build y/o test del paquete modificado cuando existan los comandos correspondientes. Si todavía no existen, revisa manualmente que no haya errores de sintaxis.
2. **Suite de tests:** ejecuta la suite de tests del paquete si existe y confirma que no se rompe la funcionalidad previamente existente. No afirmes que pasó si no se pudo ejecutar.
3. **Documentación de funciones nuevas:** documenta las funciones nuevas con el estándar del lenguaje que realmente use el paquete: JSDoc para TypeScript/JavaScript, docstrings para Python u otro estándar apropiado para el lenguaje. No presupongas que todo el monorepo usa un único lenguaje.
4. **Cambios de contexto/arquitectura:** si el cambio afecta arquitectura, alcance o decisiones documentadas en `memory-bank/`, explica qué actualización propones y pide confirmación al usuario. No modifiques el banco de memoria sin confirmación explícita.

Si no hay cambios que requieran una de estas comprobaciones (por ejemplo, un cambio solo documental sin funciones nuevas), indícalo; no inventes validaciones.

## Archivos y ámbitos protegidos

No modifiques sin confirmación explícita del usuario:

- Cualquier archivo bajo `memory-bank/`.
- `BRIEFING.md`, `CONTEXT.md` o `CONTEXT.es.md`.
- Una aplicación o servicio dentro de `uis/` o `services/` distinto del que el usuario haya pedido modificar.

La confirmación para editar un ámbito protegido debe ser clara y específica. Ante la duda, detente y pregunta.

## Alcance y ubicación

Respeta las ubicaciones descritas en `memory-bank/techContext.md` y los README de cada capa. No muevas ni dupliques código de producto en un árbol paralelo. Comprueba los manifests y configuración reales antes de afirmar que existe una tecnología, comando o capacidad de build/test.
