# REPORT — Optimizaciones de rendimiento

Cada arreglo se hizo en su propio commit y se midió con Lighthouse 13.8.0
(móvil, producción local, 3 ejecuciones; se indica la mediana). El diagnóstico
de cada problema está en `AUDIT.md`.

## Método y herramientas

- **Skills de agente:** `core-web-vitals`, `performance` y `accessibility`
  (`addyosmani/web-quality-skills`), instaladas en `.agents/skills/`. Sus
  hallazgos coinciden con P1 y P2; el detalle está en la sección 5 de
  `AUDIT.md`.
- **Medición:** Lighthouse 13.8.0 sobre el build de producción (`build` +
  `start`). Capturas en `audit/before/` y `audit/after/`.
- **P2 y P3 se midieron juntas**, no una a una: van de la mano (ambas tocan la
  configuración de build de las dos apps) y se midieron en una sola pasada. P3
  no tuvo efecto, así que la diferencia medida es atribuible a P2.
- **INP** no se mide con Lighthouse de navegación; no hay dato de interactividad
  real (ver «Límites» en `AUDIT.md`). El TBT fue ≤ 22 ms en todas las páginas.

## Resumen de resultados

| # | Arreglo | App | Métrica | Antes | Después |
|---|---|---|---|---|---|
| P1 | `sizes` correcto en la imagen del Hero | Sitio | LCP móvil | 1.356 ms | 1.281 ms |
| P1 | ídem | Sitio | Peso de la imagen del Hero | 23 KB | 19 KB |
| P1 | ídem | Sitio | Peso total de la página | 240 KB | 237 KB |
| P2 | CSS incrustado en el HTML (`inlineCss`) | Sitio | FCP | 756 ms | 603 ms |
| P2 | ídem | Sitio | LCP móvil | 1.281 ms | 1.207 ms |
| P2 | ídem | Backoffice | FCP = LCP móvil | 757 ms | 603 ms |
| P3 | `browserslist` moderno (revertido) | Ambas | Aviso *Legacy JavaScript* | 14 KiB | 14 KiB (sin cambio) |

**Refactorización:** `Card` y `Logo` (hechos), hook de menú móvil R1 (hechos).
Detalle en la sección «Refactorización».

**Qué tuvo más impacto:** P2 (CSS incrustado), con ≈150 ms menos de FCP en ambas
apps. P1 aportó ≈75 ms de LCP y 4 KB menos en el sitio. P3 no aportó nada. La
nota de Performance ya era 100 antes de empezar, así que la mejora está en las
métricas, no en la puntuación.

## P1. Imagen del Hero sobredimensionada

- **Causa:** el atributo `sizes` indicaba `100vw` en móvil, pero el CSS limita la
  imagen a `w-3/4 max-w-xs` (≈320 px como máximo). Next servía la variante de
  750 px.
- **Cambio:** `sizes="(min-width: 768px) 560px, (min-width: 427px) 320px, 75vw"`
  en `uis/website/components/Hero.tsx`.
- **Resultado:** el aviso *Improve image delivery* (≈13 KiB) desaparece del
  informe (puntuación 0 → 1). El LCP mediano baja unos 75 ms y la imagen pesa
  4 KB menos.
- **Notas:** la nota de Performance ya era 100 y sigue siendo 100. Las tres
  mediciones de cada estado fueron muy estables (LCP 1.355–1.359 ms antes,
  1.280–1.285 ms después).

## P2. CSS que bloquea el renderizado

- **Causa:** Next emite el CSS de Tailwind (≈4 KB) como `<link rel="stylesheet">`
  en el `<head>`. El navegador no pinta hasta descargarlo, y con la red
  simulada (RTT 150 ms) eso cuesta ≈150 ms.
- **Cambio:** `experimental.inlineCss: true` en el `next.config.ts` de
  `uis/website` y `uis/backoffice`. Según la documentación de Next 16, el CSS
  pasa a incrustarse en una etiqueta `<style>` en el HTML.
- **Contrapartida:** el CSS ya no se cachea por separado; los visitantes que
  vuelven lo reciben con cada página. Con un CSS de ≈4 KB es asumible.
- **Resultado:** el aviso *Render-blocking requests* desaparece (puntuación 1) en
  ambas apps. FCP baja ≈150 ms (756 → 603 ms en el sitio; 757 → 603 ms en el
  backoffice) y el LCP del sitio 1.281 → 1.207 ms. El peso total sube ≈4 KB
  (237 → 241 KB en el sitio) porque el CSS va dentro del HTML.

## Revisado y descartado

- **JavaScript sin usar (≈30 KiB en el sitio, ≈55 KiB en el backoffice):** se
  comprobó en el build que ambas apps generan los mismos chunks, casi con los
  mismos tamaños. Son el runtime de React y Next; el código propio es un único
  chunk de ≈23 KB. No hay nada propio que recortar, así que no se hizo ningún
  cambio.

## Refactorización

Los cambios son de reutilización, sin efecto visual previsto. Se verificaron con
lint y build, y los menús móviles se probaron en el navegador (375 px) en las dos
apps: abren, cierran, actualizan `aria-expanded` y `aria-label`, y se cierran al
pulsar un enlace. El tamaño del botón se conserva (44 px en el sitio, 40 px en
el backoffice). La medición final con Lighthouse no muestra regresiones.

### R1. Hook de menú móvil 
Hook `useDisclosure` y componente `HamburgerButton` para unificar `MobileMenu`
(sitio) y `MobileNav` (backoffice), que repiten estado, botón y atributos de
accesibilidad.

### R2. Componente `Card` 
Contenedor común (esquinas redondeadas, borde fino, fondo blanco) con variantes
de etiqueta (`article` / `section`) y de relleno (`md` / `lg`). Sustituye 4
copias del mismo estilo: `ServiceCard` (sitio) y `KpiCard`, `WeeklyChart` y
`ShipmentsTable` (backoffice).

### R3. Componente `Logo` 
Icono más nombre en serif, con tamaño (`sm` / `md` / `lg`) y opción de mostrar
solo el icono. Sustituye 3 copias: `Header` (sitio), `Sidebar` y `Topbar`
(backoffice). El icono ahora carga con `loading="eager"` también en la barra
superior del backoffice (antes en diferido; es un icono de 6 KB).

### Compromiso asumido: duplicación entre las dos apps
`Card.tsx` y `Logo.tsx` son **copias idénticas** en `uis/website/components/` y
`uis/backoffice/components/`. Se eliminó la duplicación *dentro* de cada app,
pero no *entre* ellas. Compartir código entre apps exigiría cambios de
arquitectura (el contexto de Docker es `./uis` y Next no compila archivos fuera
de la carpeta de la app sin configuración extra), que la consigna no permite.
Queda como mejora futura, junto con R4 (tokens de la paleta compartidos).

## Medición final

Las cuatro combinaciones (sitio y backoffice, escritorio y móvil), en producción:
Performance, Accesibilidad, Buenas prácticas y SEO en 100, CLS 0. Capturas en
`audit/after/`.

| Página | FCP antes → después | LCP antes → después |
|---|---|---|
| Sitio, escritorio | 209 → 170 ms | 309 → 287 ms |
| Sitio, móvil | 757 → 604 ms | 1.837 → 1.205 ms |
| Backoffice, escritorio | 227 → 176 ms | 227 → 176 ms |
| Backoffice, móvil | 757 → 603 ms | 757 → 603 ms |

Las puntuaciones ya eran 100 antes de empezar, por lo que la mejora medible está
en las métricas (FCP y LCP), no en la nota. No hay regresiones.
