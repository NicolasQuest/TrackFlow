# Elijo Track Flow por los siguientes tres motivos:

- Trabajando como front end me interesa profundizar un poco más el back end y datos, para ello Track Flow me propone construir una API, eventos y telemetría real.
- Es una plataforma B2B y me interesa seguir moviendome en este modelo de empresa.
- Veo usos de IA justificados, como extracción de pedidos, agente/s con RAG. Otra opción era Health-Care, pero actualmente trabajo en una SaaS de medicina y prefiero cambiar el enfoque.

## Departamentos que más llaman la atención

- **Experiencia del Cliente** (el elegido para el agente): el 80% de las consultas es repetitiva, no hay base de conocimiento ni sistema de tickets unificado y la cobertura fuera de horario es nula.
- **Última Milla y Gestión de Transportistas:** la asignación de transportista es manual, el seguimiento obliga a consultar 8 portales distintos y no hay datos históricos de rendimiento.
- **Tecnología:** no hay telemetría ni logging centralizados entre Los Ángeles y Zaragoza; cuando un endpoint falla, el otro equipo se entera por WhatsApp.

## My AI Agent Idea

_Experiencia del Cliente_ --> El 80% de las consultas a Experiencia del Cliente son repetitivas, las responde una persona y fuera del horario de oficina no hay cobertura.

Qué haría el agente: atiende por chat o correo a marcas y consumidores finales. Entiende qué pregunta (dónde está un paquete, en qué estado va una devolución, qué dice una política de envíos), consulta los datos reales mediante herramientas y responde en lenguaje claro. Para las políticas busca en una base de conocimiento y responde solo con lo que está documentado. Si la consulta es compleja, el cliente está molesto o el agente no está seguro, la deriva a una persona con un resumen del caso.

Información que necesita: el estado de los envíos y las devoluciones, la base de conocimiento de políticas, el historial de la conversación y qué tipo de cliente es (marca o consumidor final), para saber qué datos puede ver.

Qué produce o desencadena: una respuesta al cliente, un ticket con resumen cuando deriva, una etiqueta de sentimiento para detectar clientes frustrados y un registro de cada conversación para medir cuántas consultas resuelve sin ayuda humana.

Límites: solo muestra información del propio cliente, no inventa datos ni políticas, no aprueba devoluciones por su cuenta fuera de las reglas definidas y deriva ante la duda.
