
---
name: techContextUpdater
description: Esta habilidad se utiliza cuando se modifica la arquitectura, el stack tecnológico o aparecen nuevas restricciones técnicas.
---

# Objetivo
Mantener actualizado el archivo `memory-bank/techContext.md` ante cualquier cambio nuevo en el stack técnico, la arquitectura o las restricciones del proyecto.

# Inputs
- Archivos señalados por el usuario como modificados o cambios atribuibles a la tarea actual. `git status` / `git diff` pueden ayudar a identificarlos.
- Contenido actual de `memory-bank/techContext.md`.
- Acceso de lectura al repositorio para verificar manifiestos, configuraciones y estructura de carpetas.

# Pasos
1. Identifica el alcance de esta solicitud. Usa los archivos que el usuario señaló o que se modificaron como parte de la tarea actual. `git status` y `git diff` sirven para detectar cambios, pero no atribuyas automáticamente al usuario los cambios preexistentes o no relacionados. Si no puedes distinguirlos, pregunta antes de continuar.
2. Revisa solo los archivos relevantes para stack técnico, arquitectura o restricciones: manifiestos (`package.json`, lockfiles), configuración (`eslint.config.*`, `.gitignore`, `.devcontainer/`, CI) o estructura de carpetas (nuevas apps en `uis/`/`services/`, nuevos paquetes en `packages/`).
3. Si ningún cambio es relevante para `techContext.md`, dilo explícitamente y continúa al paso de registro; no generes una actualización si no hay nada que actualizar.
4. Para cada cambio relevante, verifica el hecho contra el repositorio real con el método apropiado (leer un archivo, ejecutar un comando o listar una carpeta). Nunca infieras una versión, un script o una configuración sin comprobarlo.
5. Lee `memory-bank/techContext.md` completo e identifica las frases desactualizadas o contradichas por lo verificado.
6. Redacta el diff propuesto con solo las líneas o secciones afectadas. Toda afirmación nueva o actualizada debe indicar su fuente verificada, incluida en la sección `Fuentes`.
7. Muestra el diff al usuario y espera confirmación explícita antes de escribirlo. La confirmación debe corresponder al diff mostrado; si el diff cambia, solicita confirmación nueva. No modifiques `techContext.md` sin esa confirmación.
8. Tras la confirmación, aplica solo el cambio aprobado en `memory-bank/techContext.md`. No toques `projectbrief.md` ni `progress.md`.
9. En todas las ejecuciones, incluso cuando no haya cambios, añade una entrada a `REGISTRO.md` en esta carpeta. Regístrala al terminar el análisis y, si hubo cambios, después de aplicar el diff confirmado. Usa el formato definido en `REGISTRO.md`; incluye fecha, alcance, fuentes comprobadas, conclusión (actualización propuesta o sin cambios), diff/estado de confirmación y resultado de la aplicación. No registres hechos no verificados ni afirmes que se aplicó un cambio si no ocurrió. Conserva las entradas anteriores y añade la nueva al final.

# Reglas / Restricciones
1. Antes de citar una ruta como fuente, comprueba que el archivo o directorio existe en esta pasada. No uses rutas recordadas ni supongas que una ruta mencionada en documentación sigue existiendo.
2. Distinguir siempre hecho verificado de recomendación de plantilla — si un README recomienda una tecnología pero no hay manifiesto/config que la instale, no se puede escribir como si ya estuviera implementada.
3. Editar quirúrgicamente: tocar solo las líneas/secciones contradichas por el paso de verificación, no reescribir el archivo completo ni reordenar secciones existentes sin necesidad.
4. Si un hecho no se puede verificar (el comando falla, el archivo no aparece), no se escribe ni como afirmación ni como suposición ("probablemente", "parece que") — se omite o se marca explícitamente como pendiente de verificar.
5. No tocar `projectbrief.md` ni `progress.md` bajo ninguna circunstancia — fuera de alcance de esta skill.
6. No escribir en `techContext.md` sin la confirmación explícita del usuario sobre el diff propuesto (paso 6 de la skill / regla ya existente en `AGENTS.md`).

# Criterios de aceptación
1. Toda afirmación nueva o actualizada en el diff propuesto se apoya en un archivo o comando verificado en esta misma pasada, y la fuente queda identificada en `Fuentes`.
2. Cada ruta citada como fuente fue comprobada en esta pasada y existe. No es necesario verificar rutas usadas solo como ejemplos o categorías si no se citan como evidencia.
3. Ninguna recomendación de plantilla quedó redactada como si fuera una implementación real.
4. El diff final modifica únicamente `memory-bank/techContext.md`.
5. El usuario confirmó explícitamente el diff antes de aplicarlo; si cambia después de la confirmación, se pide confirmación nueva.
6. Si no había cambios relevantes, la skill lo declaró así y no produjo ningún diff.