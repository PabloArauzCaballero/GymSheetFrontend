import { isPendingInvitation } from './cards';
import type {
  RoutineCard,
  RoutineCatalogOrder,
  RoutineCatalogQuery,
  RoutineCatalogScope,
  TrainingGoal,
} from '@gymsheet/types';

/** Lo que la persona puede cambiar en la barra de filtros del catálogo. */
export type CatalogFilterState = {
  q: string;
  objetivo: TrainingGoal | null;
  diasPorSemana: number | null;
  deMiGimnasio: boolean;
  orden: RoutineCatalogOrder;
};

export const emptyCatalogFilters: CatalogFilterState = {
  q: '',
  objetivo: null,
  diasPorSemana: null,
  deMiGimnasio: false,
  orden: 'populares',
};

export const ORDER_LABELS: Record<RoutineCatalogOrder, string> = {
  populares: 'Populares',
  recientes: 'Recientes',
  valoradas: 'Mejor valoradas',
};

/**
 * Pestañas por intención, no por alcance técnico: «Mis rutinas» (lo creado,
 * lo que me compartieron y las oficiales REPP como sección) y «Comunidad» (lo
 * público). Misma partición en móvil y web.
 */
export const CATALOG_TABS = [
  { scope: 'mine', label: 'Mis rutinas' },
  { scope: 'public', label: 'Comunidad' },
] as const satisfies readonly { scope: RoutineCatalogScope; label: string }[];

export type CatalogTab = (typeof CATALOG_TABS)[number]['scope'];

/** Las consultas que alimentan «Mis rutinas»; «Comunidad» pide `public` a secas. */
export const MINE_TAB_SCOPES = ['mine', 'shared', 'official'] as const satisfies readonly RoutineCatalogScope[];

/** Cuántos filtros (sin contar el buscador ni el orden) están aplicados. */
export function activeFilterCount(state: CatalogFilterState): number {
  return (
    (state.objetivo ? 1 : 0) + (state.diasPorSemana ? 1 : 0) + (state.deMiGimnasio ? 1 : 0)
  );
}

export function hasActiveFilters(state: CatalogFilterState): boolean {
  return activeFilterCount(state) > 0 || state.q.trim().length > 0;
}

/**
 * Traduce un alcance y los filtros a la consulta del backend. Los filtros
 * (objetivo, días, mi gimnasio, orden) solo se envían a «Comunidad»: «Mis
 * rutinas» es corta y solo se busca por texto.
 */
export function toCatalogQuery(
  scope: RoutineCatalogScope,
  state: CatalogFilterState,
  cursor?: string | null,
): RoutineCatalogQuery {
  const filtered = scope === 'public' || scope === 'all';
  return {
    scope,
    q: state.q.trim() || undefined,
    objetivo: filtered ? (state.objetivo ?? undefined) : undefined,
    diasPorSemana: filtered ? (state.diasPorSemana ?? undefined) : undefined,
    deMiGimnasio: filtered && state.deMiGimnasio ? true : undefined,
    // Comunidad ordena como pida el usuario; las listas propias, siempre lo más reciente
    // (igual que la web), para que el orden no dependa del valor por defecto del backend.
    orden: filtered ? state.orden : scope === 'official' ? undefined : 'recientes',
    cursor: cursor ?? undefined,
  };
}

export type MineSectionKey = 'invitations' | 'mine' | 'official';

export type MineSection = {
  key: MineSectionKey;
  /** `null` si la sección no necesita rótulo (lo tuyo va sin título). */
  title: string | null;
  cards: RoutineCard[];
};

/**
 * La mezcla de «Mis rutinas»: invitaciones pendientes primero, luego lo
 * creado y lo compartido conmigo (sin título, sin repetir una rutina que llega
 * por dos vías) y al final las oficiales REPP bajo su rótulo. Cada tarjeta sale
 * en una sola sección y las secciones vacías no se devuelven.
 */
export function buildMineSections(input: {
  mine: readonly RoutineCard[];
  shared: readonly RoutineCard[];
  official: readonly RoutineCard[];
}): MineSection[] {
  const seen = new Set<string>();
  const take = (cards: readonly RoutineCard[]) =>
    cards.filter((card) => {
      if (seen.has(card.id)) return false;
      seen.add(card.id);
      return true;
    });
  const invitations = take([...input.shared, ...input.mine].filter(isPendingInvitation));
  const own = take([...input.mine, ...input.shared]);
  const official = take(input.official);
  const sections: MineSection[] = [
    { key: 'invitations', title: null, cards: invitations },
    { key: 'mine', title: null, cards: own },
    { key: 'official', title: 'Recomendadas por REPP', cards: official },
  ];
  return sections.filter((section) => section.cards.length > 0);
}
