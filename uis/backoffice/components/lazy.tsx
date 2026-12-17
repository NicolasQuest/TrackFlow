"use client";

import dynamic from "next/dynamic";

/*
 * Componentes con carga diferida (Lazy Loading).
 */
export const LazyMobileNav = dynamic(() => import("./MobileNav"));
