"use client";

import dynamic from "next/dynamic";

/*
 * Componentes con carga diferida (Lazy Loading).
 *
 * Este archivo es de cliente (`"use client"`) a propósito: `next/dynamic` solo
 * separa el código en un chunk aparte cuando se llama desde un Client
 * Component. Si se llamara desde `page.tsx` o `Header.tsx` (Server Components),
 * el código seguiría en el paquete principal y no habría ninguna mejora.
 *
 * Se mantiene el renderizado en servidor (por defecto): el HTML inicial ya
 * incluye estos componentes. Así no hay saltos de diseño.
 *
 * Resultado medido (build de producción): los componentes eran pequeños (unos
 * pocos KB), así que NO hay un ahorro de bytes significativo en la carga
 * inicial. Con el SSR activado, el código queda en chunks separados, pero Next
 * sigue pidiéndolos al cargar la página, por lo que su descarga no se retrasa.
 * El lazy loading rendiría con un componente pesado (por ejemplo, un gráfico o
 * un editor); esta estructura deja preparado ese caso para cuando el sitio
 * crezca.
 *
 * `Stats` ya no se carga aquí: pasó a ser un Server Component asíncrono, que no
 * envía JavaScript al navegador, y su carga se difiere con `Suspense` (streaming).
 * Además, un Server Component asíncrono no puede importarse desde un archivo de cliente.
 *
 * Qué NO se difiere y por qué: `Hero` (su imagen es el LCP), `Services` (se ve
 * al cargar y diferirlo solo retrasaría su petición a `/services`), y `Header`
 * y `Contact` (son de servidor y no envían JavaScript).
 */

/**
 * Menú desplegable para móvil.
 *
 * Justificación: solo se usa en pantallas pequeñas (`md:hidden`) y solo al
 * pulsar el botón. Compromiso: es un componente pequeño, así que el ahorro de
 * bytes es mínimo; se difiere por el criterio de uso, no por peso.
 */
export const LazyMobileMenu = dynamic(() => import("./MobileMenu"));
