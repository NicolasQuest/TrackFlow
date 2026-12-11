# AUDIT — Auditoría inicial de rendimiento (Lighthouse)

Fecha de la medición: 2026-12-11. Rama: `feat/audit-lighthouse`.

Este documento recoge el estado **antes de cualquier arreglo**: puntuaciones
iniciales, problemas detectados con su causa raíz y el análisis de
refactorización de las dos interfaces (`uis/website` y `uis/backoffice`). Los
arreglos y su comparación antes/después irán en `REPORT.md`.

## 1. Cómo se midió

| Aspecto | Valor |
|---|---|
| Herramienta | Lighthouse 13.8.0, línea de comandos |
| Servidor | **Producción**: `npm run build` + `next start` (nunca `dev`) |
| Sitio corporativo | `http://localhost:3100/` (página de inicio) |
| Backoffice | `http://localhost:3101/` (panel principal) |
| Dispositivos | Escritorio (`--preset=desktop`) y móvil (configuración por defecto) |
| Simulación móvil | `simulate`: RTT 150 ms, 1,6 Mbps, CPU 4× más lenta |
| Stack | Next.js 16.5.1, React 19.3.1, Tailwind 4.3.3, TypeScript 5 |

Ambas apps son 100 % estáticas (`○ Static` en el build) y usan datos de ejemplo
en `lib/data.ts`, sin backend. Las mediciones se hicieron en local, sin red
real: miden el peso y la estructura de la página, no la latencia de un servidor
remoto.

**Evidencia** (capturas del informe de Lighthouse), en `audit/before/`:
`website-desktop-lighthouse.png`, `website-mobile-lighthouse.png`,
`backoffice-desktop-lighthouse.png`, `backoffice-mobile-lighthouse.png`.

## 2. Puntuaciones iniciales

| Página | Dispositivo | Performance | Accessibility | Best Practices | SEO |
|---|---|---|---|---|---|
| Sitio — inicio | Escritorio | 100 | 100 | 100 | 100 |
| Sitio — inicio | Móvil | 100 | 100 | 100 | 100 |
| Backoffice — panel | Escritorio | 100 | 100 | 100 | 100 |
| Backoffice — panel | Móvil | 100 | 100 | 100 | 100 |

### Métricas

| Página | Dispositivo | FCP | LCP | TBT | CLS | Speed Index | TTI | TTFB | Peso | Peticiones |
|---|---|---|---|---|---|---|---|---|---|---|
| Sitio | Escritorio | 209 ms | 309 ms | 0 ms | 0 | 486 ms | 311 ms | 8 ms | 237 KB | 16 |
| Sitio | Móvil | 757 ms | **1.837 ms** | 4 ms | 0 | 757 ms | 1.915 ms | 2 ms | 240 KB | 16 |
| Backoffice | Escritorio | 227 ms | 227 ms | 0 ms | 0 | 227 ms | 227 ms | 37 ms | 219 KB | 15 |
| Backoffice | Móvil | 757 ms | 757 ms | 6 ms | 0 | 757 ms | 1.619 ms | 4 ms | 215 KB | 13 |

**Lectura.** Las cuatro mediciones dan 100 en las cuatro categorías: no hay
penalizaciones en la nota. El único valor con margen es el **LCP del sitio en
móvil (≈1,8 s)**, aunque queda dentro del umbral «bueno» (< 2,5 s). El LCP
simulado varía entre ejecuciones: en una repetición salió 1,36 s. Para
comparar antes y después hay que repetir cada medición varias veces y usar la
mediana.

Las oportunidades que se listan abajo son, por tanto, **mejoras de
eficiencia que Lighthouse señala aunque la nota ya sea 100**, no fallos que
bajen la puntuación.

## 3. Problemas identificados y causa raíz

Los datos salen de los informes de Lighthouse (móvil). Cuando una causa es una
**hipótesis** (no comprobada todavía en el código), se indica así.

### P1. Imagen del Hero sobredimensionada — *Improve image delivery* (≈13 KiB)

- **Dónde:** sitio, `components/Hero.tsx`. Es el elemento del **LCP** (se
  comprobó en el informe: `img.mx-auto` dentro del `Hero`).
- **Síntoma:** Next sirve `hero.webp` con `w=750`, 22,7 KB, de los que
  Lighthouse considera 13,5 KB desperdiciados. En móvil la imagen se pinta a
  273 × 273 px.
- **Causa raíz:** el atributo `sizes` del `<Image>` dice
  `(min-width: 768px) 560px, 100vw`, es decir, «en móvil ocupa todo el
  ancho». Pero el CSS la limita a `w-3/4 max-w-xs` (≈288 px). El navegador
  elige una variante de 750 px cuando bastaría una de ≈400 px. Es una
  **discrepancia entre `sizes` y el tamaño real renderizado**, introducida al
  compactar el Hero en móvil.
- **Impacto:** más bytes en el recurso del LCP (peso y tiempo de descarga en
  redes lentas).
- **Arreglo previsto:** ajustar `sizes` al ancho real
  (`(min-width: 768px) 560px, 288px`) y comprobar si conviene regenerar
  `hero.webp` a un tamaño de origen menor (hoy 960 × 960).

### P2. CSS que bloquea el renderizado — *Render-blocking requests* (≈150 ms)

- **Dónde:** ambas apps. Una única hoja de estilos
  (`/_next/static/chunks/*.css`, ≈4 KB) en ambas.
- **Causa raíz:** Next.js emite el CSS compilado de Tailwind como
  `<link rel="stylesheet">` en el `<head>`. El navegador no pinta nada hasta
  descargarlo y procesarlo; con la red simulada (RTT 150 ms) ese viaje de ida y
  vuelta cuesta ≈150 ms antes del primer pintado.
- **Impacto:** retrasa FCP y, en cadena, LCP. Es un problema de la
  **estrategia de entrega del CSS**, no de su tamaño (4 KB es poco).
- **Arreglo previsto:** evaluar si el framework permite incrustar el CSS crítico
  en el HTML (opción de Next para *inline CSS*; se verificará en la
  documentación de la versión instalada antes de aplicarlo).

### P3. JavaScript heredado — *Legacy JavaScript* (≈14 KiB)

- **Dónde:** ambas apps, en el chunk de framework (`_next/static/chunks/*.js`,
  ≈72 KB).
- **Síntoma:** Lighthouse detecta polyfills de `Array.prototype.at`,
  `Array.prototype.flat`, `Array.prototype.flatMap` y `Object.fromEntries`.
- **Causa raíz (hipótesis):** es el runtime de Next/React. Se incluyen 
  polyfills porque la lista de navegadores objetivo por defecto 
  abarca versiones que no traen esas APIs. Declarar un `browserslist`
  moderno en `package.json` debería eliminarlos. **A confirmar** probando el
  cambio y midiendo.
- **Impacto:** ≈14 KiB de JS extra que se descarga, analiza y ejecuta.

### P4. JavaScript sin usar — *Reduce unused JavaScript* (30 KiB sitio / 55 KiB backoffice)

- **Dónde:** el chunk de framework (≈72 KB, ≈31 KB sin ejecutar al cargar) en
  ambas apps. El **backoffice añade un segundo chunk** de ≈47 KB con ≈25 KB sin
  ejecutar, que el sitio no tiene.
- **Causa raíz (hipótesis):** en el chunk compartido es código del runtime de
  React/Next que no se usa en la carga inicial; apenas es controlable desde
  nuestro código. El segundo chunk del backoffice coincide con que esa app tiene
  más código de cliente que el sitio. **Falta verificar** qué módulos
  contiene con el analizador de bundles antes de actuar.
- **Impacto:** descarga y parseo de código que no se necesita en la primera
  pantalla.

### P5. Tareas largas en el hilo principal — *Avoid long main-thread tasks*

- **Dónde:** ambas apps. Se detectan 2 tareas de 64–74 ms: una sin atribuir
  (≈0,6 s, arranque) y otra dentro del chunk de framework (≈2,2–2,6 s).
- **Causa raíz:** hidratación de React: tras cargar, el cliente reejecuta el
  árbol para volverlo interactivo. En el sitio lo hace `MobileMenu`; en el
  backoffice, `MobileNav`; el resto de componentes son de servidor.
- **Impacto:** **bajo**. El TBT es de 0–6 ms, porque ninguna supera los 50 ms
  de forma sostenida. Se documenta como riesgo, no como defecto actual.

### P6. Cadena crítica de red — *Network dependency tree*

- **Dónde:** ambas apps. El informe muestra la cadena crítica de peticiones
  (documento HTML y los recursos que dependen de él) y avisa de que no hay
  orígenes con `preconnect`.
- **Causa raíz:** es consecuencia de P2: la ruta crítica incluye la hoja de
  estilos. No hay orígenes externos que precargar: las fuentes de Geist las
  sirve `next/font` desde el propio dominio.
- **Impacto:** informativo. Se resuelve con P2 y no requiere acción propia.

### Resumen de prioridades

| # | Problema | Afecta a | Impacto esperado | Esfuerzo |
|---|---|---|---|---|
| P1 | `sizes` incorrecto en la imagen del Hero | Sitio (LCP) | Alto sobre el LCP móvil | Bajo |
| P2 | CSS bloqueante | Ambas (FCP/LCP) | Medio | Bajo–medio |
| P3 | Polyfills de JS heredado | Ambas | Medio (14 KiB) | Bajo |
| P4 | JS sin usar | Ambas | Medio–bajo | Medio–alto |
| P5 | Tareas largas | Ambas | Bajo | — (monitorizar) |
| P6 | Cadena de red | Ambas | Informativo | — (sigue a P2) |
| P7 | Enlaces sin destino | Ambas (usabilidad) | Sin efecto en la nota | Bajo |

Orden propuesto de ataque, **un problema por commit y una medición tras cada
uno**: P1 → P2 → P3 → P4 → P7. P5 y P6 no requieren arreglo propio.

## 4. Análisis de refactorización: duplicidades entre frontends

Se compararon `uis/website` y `uis/backoffice`, que se construyeron por
separado. Candidatos a componente o hook compartido:

### R1. Menú móvil con estado — **candidato a Custom Hook**

- **Dónde:** `website/components/MobileMenu.tsx` y
  `backoffice/components/MobileNav.tsx`.
- **Qué se repite:** la misma lógica y el mismo marcado: estado `open` con
  `useState`, función `close`, botón de hamburguesa con los mismos dos
  trazados SVG (menú y cruz), los mismos atributos de accesibilidad
  (`aria-label`, `aria-expanded`, `aria-controls`) y un panel
  `absolute inset-x-0 top-full` que se cierra al pulsar un enlace. Solo cambian
  los colores y la lista de enlaces.
- **Propuesta:** extraer un hook `useDisclosure()` (estado abierto/cerrado,
  `toggle`, `close`) y un componente `HamburgerButton`. Reduce la lógica
  repetida y es el candidato más claro para el requisito de «al menos un hook
  o componente reutilizable».

### R2. Tarjeta base — **candidato a componente**

- **Dónde:** `ServiceCard` (sitio), `KpiCard`, `WeeklyChart` y `ShipmentsTable`
  (backoffice).
- **Qué se repite:** el contenedor `rounded-2xl border border-ink/10 bg-white p-6`
  (en `ServiceCard`, `p-8`). Son **4 usos** del mismo patrón visual con
  pequeñas variaciones de relleno.
- **Propuesta:** un componente `Card` con la variante de relleno como prop.
  Cambiar el radio, el borde o el fondo hoy exige editar 4 archivos.

### R3. Marca (logo + nombre) — **candidato a componente**

- **Dónde:** `website/components/Header.tsx`, `backoffice/components/Sidebar.tsx`
  y `backoffice/components/Topbar.tsx`.
- **Qué se repite:** el `<Image>` de `logo-icono.webp` con ancho y alto
  (117 × 88) y, en dos de ellos, el texto «TrackFlow» en `font-serif`. Varían
  la altura (`h-11`, `h-9`, `h-8`) y el tamaño del texto.
- **Propuesta:** un componente `Logo` con una prop de tamaño y otra para
  mostrar u ocultar el texto.

### R4. Paleta y estilos base — **duplicación de configuración**

- **Dónde:** `app/globals.css` de ambas apps. Los tokens de color
  (`--background`, `--foreground`, `--surface`, `--paper`, `--ink`, `--accent`,
  `--accent-foreground`) y el bloque `@theme inline` están **copiados
  idénticos**; también se duplica el archivo `logo-icono.webp`.
- **Riesgo:** cualquier ajuste de marca hay que hacerlo dos veces y pueden
  divergir (de hecho, la regla `body` ya difiere entre apps).
- **Propuesta:** definir los tokens en un único archivo importado por ambas.

### Observaciones menores

- `NavLink` (sitio) y `NavItem` (backoffice) son tipos casi iguales: `NavItem`
  es `NavLink` más el campo `current`. Encajan en un modelo compartido.
- `lib/format.ts` solo existe en el backoffice; no hay duplicidad hoy.

### Restricción de arquitectura para compartir código

Compartir código **entre** las dos apps no es trivial en este repositorio:

- Docker construye `uis/` con `./uis` como contexto, por lo que la imagen no
  puede ver carpetas hermanas como `packages/shared/` (la plantilla trae
  `@repo/shared-types`, pero el repo no tiene workspaces configurados en la
  raíz).
- Next.js con Turbopack no compila archivos fuera de la carpeta de la app sin
  configuración extra.

Como la consigna prohíbe reestructurar la arquitectura, la propuesta es
**extraer primero dentro de cada app** (R1 y R2 ya reducen duplicación y
cumplen el requisito) y dejar una carpeta compartida dentro de `uis/` como
decisión posterior, a validar con el equipo, porque exigiría cambios en
Docker y en la configuración de Next.

### Plan de refactorización

1. **R1** — hook `useDisclosure` + `HamburgerButton`, usados por `MobileMenu`
   y `MobileNav`. *(Candidato para el entregable de «al menos un hook o
   componente reutilizable».)*
2. **R2** — componente `Card` en cada app.
3. **R3** — componente `Logo`.
4. **R4** — tokens compartidos: solo tras decidir la ubicación de la carpeta
   compartida.

## 5. Revisión con agente (Core Web Vitals, rendimiento y accesibilidad)

Además de las mediciones propias, se ejecutó una revisión con un agente que
cubrió Core Web Vitals, rendimiento, accesibilidad y comprobaciones generales
sobre `uis/website` y `uis/backoffice`. Lo siguiente es lo que **informó esa
ejecución**; las cifras de esta sección no son mediciones de este documento.

> **Pendiente de completar:** indicar aquí qué skills se usaron y con qué
> comando se instalaron, como evidencia de su uso.

**Resultados informados**

- Lighthouse 13.8.0: 100 en Performance, Accessibility, Best Practices y SEO,
  en móvil y escritorio, en ambas apps (coincide con la sección 2).
- Mediana de LCP en tres ejecuciones móviles: **1.316 ms** (sitio) y
  **769 ms** (backoffice). CLS: 0 en ambas. Son valores compatibles con la
  variación observada en las mediciones propias (1,36–1,84 s en el sitio).
- Axe no detectó violaciones en escritorio ni en móvil.
- El menú móvil se abre con teclado y no se observó desbordamiento horizontal.

**Hallazgos priorizados por el agente**

| Hallazgo | Relación con este documento |
|---|---|
| Imagen del Hero sobredimensionada (≈13,5 KiB evitables; `sizes` indica `100vw` en móvil y el CSS la limita a ≈288 px) | Coincide con **P1** |
| CSS bloqueante (≈140–150 ms) | Coincide con **P2** |
| JS sin usar (≈30 KiB sitio, ≈55 KiB backoffice) | Coincide con **P4** |

**Límites de la medición (según el agente)**

- Producción local: no hay datos CrUX de usuarios reales.
- Lighthouse de navegación **no mide INP**; TBT no lo sustituye. La
  interactividad real queda sin medir.
- Axe sin hallazgos no equivale a una certificación WCAG completa.
- El backoffice usa datos de ejemplo (`lib/data.ts`).

**Conclusión:** la revisión independiente confirma los hallazgos de las
secciones 2 y 3 y aporta uno nuevo (P7). No contradice ninguna medición.
