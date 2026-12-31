import { describe, expect, it } from 'vitest';
import {
  activeFilterCount,
  catalogSearch,
  clearFilters,
  defaultCatalogState,
  parseCatalogState,
  toCatalogQuery,
  toMineQueries,
} from './catalog-state';

const parse = (search: string) => parseCatalogState(new URLSearchParams(search));

describe('estado del catálogo en la URL', () => {
  it('arranca en Mis rutinas, ordenadas por popularidad y sin filtros', () => {
    expect(parse('')).toEqual(defaultCatalogState);
    expect(defaultCatalogState.tab).toBe('mias');
  });

  it('ignora valores que no son del catálogo', () => {
    const state = parse('tab=otra&objetivo=BOGUS&dias=9&orden=azar&sub=x');
    expect(state).toEqual(defaultCatalogState);
  });

  it('los enlaces de antes siguen abriendo lo que abrían', () => {
    expect(parse('tab=publicas').tab).toBe('comunidad');
    expect(parse('tab=repp').tab).toBe('mias');
    expect(parse('tab=mias&sub=compartidas').tab).toBe('mias');
  });

  it('va y vuelve sin perder nada', () => {
    const original = parse('tab=comunidad&q=empuje&objetivo=FUERZA&dias=4&orden=valoradas');
    expect(parse(catalogSearch(original))).toEqual(original);
  });

  it('deja la URL vacía cuando todo es lo de siempre', () => {
    expect(catalogSearch(defaultCatalogState)).toBe('');
  });

  it('Comunidad pide lo público con filtros y el orden elegido', () => {
    const query = toCatalogQuery(parse('tab=comunidad&gym=1&orden=valoradas&objetivo=FUERZA&dias=4'));
    expect(query).toMatchObject({ scope: 'public', deMiGimnasio: true, orden: 'valoradas', objetivo: 'FUERZA', diasPorSemana: 4 });
  });

  it('Mis rutinas pide lo creado, lo compartido y lo oficial, y solo filtra por texto', () => {
    const queries = toMineQueries(parse('q=press&gym=1&objetivo=FUERZA'));
    expect(Object.values(queries).map((q) => q.scope)).toEqual(['mine', 'shared', 'official']);
    for (const q of Object.values(queries)) {
      expect(q).toMatchObject({ q: 'press', orden: 'recientes' });
      expect(q).not.toHaveProperty('deMiGimnasio');
      expect(q).not.toHaveProperty('objetivo');
    }
  });

  it('cuenta los filtros y los limpia', () => {
    const state = parse('tab=comunidad&q=press&objetivo=FUERZA&dias=3&gym=1');
    expect(activeFilterCount(state)).toBe(4);
    expect(activeFilterCount(clearFilters(state))).toBe(0);
    // En Mis rutinas solo el texto se aplica.
    expect(activeFilterCount(parse('tab=mias&gym=1&objetivo=FUERZA'))).toBe(0);
    expect(activeFilterCount(parse('tab=mias&q=a'))).toBe(1);
  });
});
