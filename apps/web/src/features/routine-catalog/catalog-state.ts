import {
  routineCatalogOrders,
  trainingGoals,
  type RoutineCatalogOrder,
  type RoutineCatalogQuery,
  type TrainingGoal,
} from '@gymsheet/types';

/**
 * El estado del catálogo vive en la URL (`?tab=comunidad&q=…`): se puede
 * compartir, el botón Atrás de la ficha vuelve a la misma vista y no hace
 * falta guardar nada en el navegador.
 *
 * Dos pestañas por intención, las mismas que el móvil: «Mis rutinas» (lo que
 * creé, lo que me compartieron y las oficiales REPP como sección) y
 * «Comunidad» (lo público). Los enlaces viejos siguen valiendo: `publicas`
 * abre Comunidad; `repp` y `mias&sub=…` abren Mis rutinas.
 */
export const catalogTabs = ['mias', 'comunidad'] as const;
export type CatalogTab = (typeof catalogTabs)[number];

export type CatalogState = {
  tab: CatalogTab;
  q: string;
  objetivo: TrainingGoal | null;
  dias: number | null;
  gym: boolean;
  orden: RoutineCatalogOrder;
};

export const DEFAULT_ORDER: RoutineCatalogOrder = 'populares';

export const defaultCatalogState: CatalogState = {
  tab: 'mias',
  q: '',
  objetivo: null,
  dias: null,
  gym: false,
  orden: DEFAULT_ORDER,
};

/** Nombres de pestaña de antes de «Mis rutinas / Comunidad». */
const LEGACY_TABS: Record<string, CatalogTab> = { publicas: 'comunidad', repp: 'mias' };

type Params = { get(name: string): string | null };

function pick<T extends string>(value: string | null, allowed: readonly T[]): T | null {
  return allowed.find((candidate) => candidate === value) ?? null;
}

export function parseCatalogState(params: Params): CatalogState {
  const dias = Number(params.get('dias'));
  return {
    tab: pick(params.get('tab'), catalogTabs) ?? LEGACY_TABS[params.get('tab') ?? ''] ?? defaultCatalogState.tab,
    q: (params.get('q') ?? '').slice(0, 80),
    objetivo: pick(params.get('objetivo'), trainingGoals),
    dias: Number.isInteger(dias) && dias >= 1 && dias <= 7 ? dias : null,
    gym: params.get('gym') === '1',
    orden: pick(params.get('orden'), routineCatalogOrders) ?? DEFAULT_ORDER,
  };
}

/** Solo lo que se aparta de los valores por omisión, para que la URL se quede corta. */
export function catalogSearch(state: CatalogState): string {
  const params = new URLSearchParams();
  if (state.tab !== defaultCatalogState.tab) params.set('tab', state.tab);
  if (state.q.trim()) params.set('q', state.q.trim());
  if (state.objetivo) params.set('objetivo', state.objetivo);
  if (state.dias) params.set('dias', String(state.dias));
  if (state.gym) params.set('gym', '1');
  if (state.orden !== DEFAULT_ORDER) params.set('orden', state.orden);
  return params.toString();
}

/** Qué le pedimos al servidor en «Comunidad»: todo lo público, con filtros y orden. */
export function toCatalogQuery(state: CatalogState): Omit<RoutineCatalogQuery, 'cursor'> {
  return {
    scope: 'public',
    ...(state.q.trim() ? { q: state.q.trim() } : {}),
    ...(state.objetivo ? { objetivo: state.objetivo } : {}),
    ...(state.dias ? { diasPorSemana: state.dias } : {}),
    ...(state.gym ? { deMiGimnasio: true } : {}),
    orden: state.orden,
    limit: 12,
  };
}

/**
 * «Mis rutinas» junta tres consultas —lo creado, lo compartido conmigo y las
 * oficiales REPP— y solo se filtra por texto: son listas cortas.
 */
export function toMineQueries(
  state: CatalogState,
): Record<'mine' | 'shared' | 'official', Omit<RoutineCatalogQuery, 'cursor'>> {
  const base = { ...(state.q.trim() ? { q: state.q.trim() } : {}), orden: 'recientes' as const, limit: 12 };
  return {
    mine: { scope: 'mine', ...base },
    shared: { scope: 'shared', ...base },
    official: { scope: 'official', ...base },
  };
}

/**
 * Cuántos filtros están puestos (el buscador cuenta). El orden no es un filtro.
 * Objetivo, días y «de mi gimnasio» solo se aplican en Comunidad.
 */
export function activeFilterCount(state: CatalogState): number {
  const community = state.tab === 'comunidad';
  return (
    (state.q.trim() ? 1 : 0) +
    (community && state.objetivo ? 1 : 0) +
    (community && state.dias ? 1 : 0) +
    (community && state.gym ? 1 : 0)
  );
}

export function clearFilters(state: CatalogState): CatalogState {
  return { ...state, q: '', objetivo: null, dias: null, gym: false };
}
