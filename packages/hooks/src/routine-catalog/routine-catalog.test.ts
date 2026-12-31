import { describe, expect, it } from 'vitest';
import type { Routine, RoutineCard } from '@gymsheet/types';
import {
  activeFilterCount,
  compactCount,
  downloadsLabel,
  personInitials,
  ratingValue,
  authorLabel,
  cardSubtitle,
  dayView,
  durationLabel,
  emptyCatalogFilters,
  hasActiveFilters,
  invitationHeadline,
  isAnyDayRoutine,
  ratingLabel,
  routineColumns,
  setsLabel,
  toCatalogQuery,
  CATALOG_TABS,
  MINE_TAB_SCOPES,
  buildMineSections,
  weekDots,
  diffRoutineVersions,
} from './index';

const card = (patch: Partial<RoutineCard> = {}): RoutineCard => ({
  id: 'a',
  nombre: 'Empuje 4 días',
  descripcion: null,
  objetivo: 'FUERZA',
  duracionSemanas: 12,
  diasPorSemana: 4,
  ejerciciosTotal: 20,
  visibilidad: 'PUBLIC',
  esOficial: false,
  esMia: false,
  autor: { id: 'u', nombre: 'Ana P.' },
  atribucion: null,
  valoracion: { promedio: 4.6, total: 32 },
  copias: 3,
  publicadaEn: null,
  version: 1,
  estadoModeracion: 'VISIBLE',
  dias: [1, 2, 4, 5].map((d) => ({ diaSemana: d, nombre: null, ejerciciosTotal: 5 })),
  invitacion: null,
  ...patch,
});

describe('catálogo: consulta', () => {
  it('Comunidad lleva filtros y orden; las demás no', () => {
    const state = { ...emptyCatalogFilters, objetivo: 'FUERZA' as const, diasPorSemana: 4, deMiGimnasio: true };
    expect(toCatalogQuery('public', state)).toMatchObject({
      scope: 'public', objetivo: 'FUERZA', diasPorSemana: 4, deMiGimnasio: true, orden: 'populares',
    });
    const official = toCatalogQuery('official', state);
    expect(official.scope).toBe('official');
    expect(official.objetivo).toBeUndefined();
    expect(official.orden).toBeUndefined();
    expect(toCatalogQuery('mine', state).diasPorSemana).toBeUndefined();
    expect(toCatalogQuery('mine', state).orden).toBe('recientes');
    expect(toCatalogQuery('shared', state).orden).toBe('recientes');
  });
  it('las pestañas son «Mis rutinas» y «Comunidad»', () => {
    expect(CATALOG_TABS.map((tab) => [tab.scope, tab.label])).toEqual([
      ['mine', 'Mis rutinas'],
      ['public', 'Comunidad'],
    ]);
    expect(MINE_TAB_SCOPES).toEqual(['mine', 'shared', 'official']);
  });
  it('«Mis rutinas» ordena invitaciones, lo tuyo y las oficiales sin repetir', () => {
    const pending = card({
      id: 'inv',
      invitacion: { id: 'i', estado: 'PENDING', origen: 'INVITACION', deParte: { id: 'u', nombre: 'Ana P.' } },
    });
    const sections = buildMineSections({
      mine: [card({ id: 'm1', esMia: true }), card({ id: 'dup', esMia: true })],
      shared: [pending, card({ id: 'dup' }), card({ id: 's1' })],
      official: [card({ id: 'o1', esOficial: true }), card({ id: 'm1', esOficial: true })],
    });
    expect(sections.map((section) => [section.key, section.title, section.cards.map((c) => c.id)])).toEqual([
      ['invitations', null, ['inv']],
      ['mine', null, ['m1', 'dup', 's1']],
      ['official', 'Recomendadas por REPP', ['o1']],
    ]);
  });
  it('sin tarjetas no hay secciones', () => {
    expect(buildMineSections({ mine: [], shared: [], official: [] })).toEqual([]);
  });
  it('cuenta los filtros aplicados, sin el buscador', () => {
    expect(activeFilterCount(emptyCatalogFilters)).toBe(0);
    expect(activeFilterCount({ ...emptyCatalogFilters, objetivo: 'FUERZA', deMiGimnasio: true })).toBe(2);
    expect(hasActiveFilters({ ...emptyCatalogFilters, q: ' press ' })).toBe(true);
    expect(hasActiveFilters(emptyCatalogFilters)).toBe(false);
  });
  it('pasa el cursor tal cual', () => {
    expect(toCatalogQuery('public', emptyCatalogFilters, 'abc').cursor).toBe('abc');
  });
});

describe('catálogo: tarjetas', () => {
  it('describe la duración y los días', () => {
    expect(durationLabel(12)).toBe('3 meses');
    expect(durationLabel(6)).toBe('6 semanas');
    expect(durationLabel(1)).toBe('1 semana');
    expect(durationLabel(null)).toBe('Sin duración fija');
    expect(cardSubtitle(card())).toBe('4 días/sem · 3 meses');
    expect(cardSubtitle(card({ diasPorSemana: 1, duracionSemanas: null }))).toBe('1 día/sem · Sin duración fija');
  });
  it('marca los días que entrena', () => {
    expect(weekDots(card()).map((d) => d.entrena)).toEqual([true, true, false, true, true, false, false]);
  });
  it('autor, valoración e invitación', () => {
    expect(authorLabel(card({ esOficial: true }))).toBe('REPP');
    expect(authorLabel(card({ esMia: true }))).toBe('Tú');
    expect(authorLabel(card())).toBe('Ana P.');
    expect(ratingLabel({ promedio: 4.6, total: 32 })).toBe('★ 4,6 (32)');
    expect(ratingLabel({ promedio: null, total: 0 })).toBe('Sin valoraciones');
    expect(
      invitationHeadline(card({ invitacion: { id: 'i', estado: 'PENDING', origen: 'INVITACION', deParte: { id: 'u', nombre: 'Ana P.' } } })),
    ).toBe('Ana P. te compartió «Empuje 4 días»');
  });
});

const exercise = (id: string, nombre: string) =>
  ({ id, nombre, grupoMuscular: 'Pecho' }) as unknown as NonNullable<Routine['dias'][number]['ejercicios'][number]['ejercicio']>;

const routine = {
  dias: [
    {
      id: 'd1', diaSemana: 2, nombre: 'Tirón', orden: 1,
      ejercicios: [
        { id: 're1', orden: 1, seriesObjetivo: 4, repsMin: 8, repsMax: 12, pesoObjetivoKg: 60, rirObjetivo: null, descansoSeg: null, nota: null, ejercicio: exercise('e1', 'Remo') },
      ],
    },
    { id: 'd2', diaSemana: null, nombre: null, orden: 2, ejercicios: [] },
  ],
} as unknown as Routine;

describe('calendario', () => {
  it('columnas de la semana y rutina de cualquier día', () => {
    const cols = routineColumns(routine);
    expect(cols[1]).toMatchObject({ dia: 2, entrena: true, nombre: 'Tirón', ejercicios: 1 });
    expect(cols[0]?.entrena).toBe(false);
    expect(isAnyDayRoutine(routine)).toBe(false);
    expect(isAnyDayRoutine({ dias: [{ ...routine.dias[1]! }] })).toBe(true);
  });
  it('la hoja del día toma series de la semana generada y marca el ajuste', () => {
    const week = {
      numero: 4, esDescarga: true, factorVolumen: 0.5, factorCarga: 0.9, nota: null,
      dias: [{ diaId: 'd1', diaSemana: 2, nombre: 'Tirón', ejercicios: [{ routineExerciseId: 're1', ejercicioId: 'e1', orden: 1, series: 2, repsMin: 8, repsMax: 12, pesoObjetivoKg: 54, descansoSeg: null, rirObjetivo: null, nota: null, grupo: null, grupoTipo: null, descansoEntreSeg: null, duracionSeg: null }] }],
    };
    const view = dayView(routine, week, 'd1');
    expect(view?.titulo).toBe('Martes · Tirón');
    expect(view?.ejercicios[0]).toMatchObject({ nombre: 'Remo', series: 2, pesoObjetivoKg: 54, ajustado: true });
    expect(dayView(routine, undefined, 'd1')?.ejercicios[0]?.ajustado).toBe(false);
    expect(dayView(routine, week, 'nope')).toBeNull();
    expect(dayView(routine, week, 'd2')?.titulo).toBe('Cualquier día');
  });
  it('series y repeticiones en una línea', () => {
    expect(setsLabel({ series: 3, repsMin: 8, repsMax: 12 })).toBe('3 × 8–12');
    expect(setsLabel({ series: 5, repsMin: 5, repsMax: 5 })).toBe('5 × 5');
    expect(setsLabel({ series: 4, repsMin: null, repsMax: null })).toBe('4 series');
    expect(setsLabel({ series: 3, repsMin: null, repsMax: null, duracionSeg: 30 })).toBe('3 × 30 s');
    expect(setsLabel({ series: 2, repsMin: 8, repsMax: 12, duracionSeg: 90 })).toBe('2 × 1:30 min');
  });
});

describe('versión nueva', () => {
  const item = (id: string, nombre: string, series: number, reps: [number, number]) => ({
    id: `re-${id}`, orden: 1, seriesObjetivo: series, repsMin: reps[0], repsMax: reps[1], pesoObjetivoKg: null,
    rirObjetivo: null, descansoSeg: null, nota: null, ejercicio: exercise(id, nombre),
  });
  const day = (diaSemana: number | null, ejercicios: ReturnType<typeof item>[]) => ({
    id: `d${diaSemana}`, diaSemana, nombre: null, orden: 1, ejercicios,
  });
  const as = (dias: ReturnType<typeof day>[]) => ({ dias }) as unknown as Routine;

  it('lista lo añadido, quitado y ajustado', () => {
    const copy = as([day(1, [item('a', 'Press', 3, [8, 12]), item('b', 'Remo', 3, [8, 12])]), day(3, [item('c', 'Sentadilla', 4, [5, 5])])]);
    const source = as([day(1, [item('a', 'Press', 4, [6, 8]), item('d', 'Fondos', 3, [10, 12])]), day(5, [item('e', 'Curl', 3, [10, 12])])]);
    const texts = diffRoutineVersions(copy, source).map((c) => c.texto);
    expect(texts).toContain('Lunes: Press pasa de 3 × 8–12 a 4 × 6–8');
    expect(texts).toContain('Lunes: se añade Fondos');
    expect(texts).toContain('Lunes: se quita Remo');
    expect(texts).toContain('Día nuevo: Viernes (1 ejercicios)');
    expect(texts).toContain('Se quita el día Miércoles');
  });
  it('sin diferencias no devuelve nada', () => {
    const r = as([day(1, [item('a', 'Press', 3, [8, 12])])]);
    expect(diffRoutineVersions(r, r)).toEqual([]);
  });
});

describe('estadísticas e iniciales de la tarjeta', () => {
  it('descargas en singular, plural y cifra corta', () => {
    expect(downloadsLabel(1)).toBe('1 descarga');
    expect(downloadsLabel(0)).toBe('0 descargas');
    expect(downloadsLabel(1240)).toBe('1,2 mil descargas');
    expect(compactCount(1000)).toBe('1 mil');
    expect(compactCount(15300)).toBe('15 mil');
  });
  it('valoración: null sin reseñas, con coma decimal si las hay', () => {
    expect(ratingValue({ promedio: null, total: 0 })).toBeNull();
    expect(ratingValue({ promedio: 4.56, total: 5 })).toBe('4,6');
  });
  it('iniciales: primera y última palabra', () => {
    expect(personInitials('Diego Ramírez Soto')).toBe('DS');
    expect(personInitials('  ana ')).toBe('A');
    expect(personInitials('')).toBe('?');
  });
});
