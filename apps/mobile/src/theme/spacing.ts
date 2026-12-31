/**
 * Espaciado (C8.2): rejilla 2·4·8·12·16·20·24·32·40.
 *
 * Los nombres de siempre (`xs`…`2xl`) se mantienen para no romper pantallas;
 * los pasos intermedios que faltaban (12 y 20, los que más se escribían a mano)
 * tienen nombre propio. `2xl` (48) queda solo por compatibilidad.
 */
export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  smd: 12,
  md: 16,
  mdl: 20,
  lg: 24,
  xl: 32,
  xxl: 40,
  '2xl': 48,
} as const;

/**
 * Margen lateral de pantalla: 24, el mismo que ya usaban las pantallas de
 * acceso, de formulario y de interacciones. Con 20 las tarjetas de Rutinas
 * quedaban pegadas al borde (revisión de TestFlight del 2026-10-11).
 */
export const gutter = 24;

/** Ritmo vertical dentro de una tarjeta. */
export const cardGap = 12;

/** Relleno interior de una tarjeta. */
export const cardPadding = 20;

/** Distancia entre secciones de una pantalla. */
export const screenGap = 32;

/** Hueco entre la etiqueta de una sección y lo que etiqueta. */
export const sectionGap = 12;

/** Objetivo táctil mínimo (HIG 44). */
export const minTouchTarget = 44;

/** Objetivo táctil de la casa para la acción principal y el entrenamiento. */
export const comfortableTouchTarget = 48;

/**
 * Altos de control: tres escalones (antes convivían 40/44/48/52).
 * `sm` chip de filtro · `md` botón de filtro, búsqueda y segmentado ·
 * `lg` acción principal. Por debajo de 44 la zona de toque se completa con
 * `hitSlop` (ver `hitSlopFor`), no con más alto visual.
 */
export const controlHeights = { sm: 32, md: 40, lg: 48 } as const;

/** `hitSlop` que lleva un control de `height` hasta el objetivo táctil de 44. */
export function hitSlopFor(height: number) {
  const extra = Math.max(0, Math.ceil((minTouchTarget - height) / 2));
  return { top: extra, bottom: extra };
}

/** Tamaños de icono: cada icono elige uno de estos. */
export const iconSizes = {
  xs: 12,
  sm: 16,
  md: 20,
  lg: 24,
  xl: 32,
  '2xl': 40,
  /**
   * 3D icon tile of the Comunidad «⋯» sheet. Coupled to `ICON_SIZE` in
   * `scripts/render-community-icons.mjs`: the PNGs are rendered at exactly
   * this size (@1x/@2x/@3x). Change both together and re-run the script.
   */
  tile: 56,
} as const;

/** Tamaños de miniatura de ejercicio (C8.1). */
export const thumbSizes = {
  /** Apiladas en una tarjeta de día. */
  stack: 40,
  /** Fila de ejercicio. */
  row: 64,
  /** Portada. */
  cover: 88,
} as const;

/** Columna de texto cómoda; más allá, los márgenes absorben el ancho. */
export const maxContentWidth = 560;

/** Ancho a partir del cual una columna de teléfono desperdicia pantalla. */
export const tabletBreakpoint = 700;

/** Tope con dos columnas. */
export const maxWideContentWidth = 1040;

/**
 * Proporción de una portada: 3:2, la de las láminas del catálogo (850×567).
 * Con una portada más alta la imagen se recorta por los lados y se amplía
 * (a 3× se veía blanda); a 3:2 llena el ancho sin recorte.
 */
export const coverAspect = 3 / 2;
