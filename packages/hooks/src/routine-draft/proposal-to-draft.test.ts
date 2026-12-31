import { describe, expect, it } from 'vitest';
import { BUNDLED_POOL } from '@gymsheet/routine-engine/test-pool';
import { EQUIPMENT_PRESETS, GOALS, LEVELS, generateProposal } from '@gymsheet/routine-engine';
import { evaluateQuality } from './quality';
import { answersFromProfile, answersToInput, pendingQuestions } from './repi-builder';
import { routineDraftReducer, createInitialState } from './reducer';
import { proposalToDraft } from './proposal-to-draft';
import { firstInvalidStep } from './validation';

describe('proposalToDraft', () => {
  it('toda propuesta del motor pasa validateStep y no tiene bloqueos de calidad', () => {
    for (const goal of GOALS) {
      for (const level of LEVELS) {
        for (const days of [2, 3, 4, 5, 6]) {
          const proposal = generateProposal({ goal, level, daysPerWeek: days, pool: BUNDLED_POOL, equipment: EQUIPMENT_PRESETS.gym });
          const draft = proposalToDraft(proposal);
          const label = `${goal}/${level}/${days}`;
          expect(firstInvalidStep(draft), label).toBeNull();
          expect(evaluateQuality(draft).bloqueos, label).toEqual([]);
          expect(draft.dias.map((d) => d.diaSemana)).toEqual([...draft.dias.map((d) => d.diaSemana)].sort());
        }
      }
    }
  });

  it('conserva series, repeticiones, RIR y descansos y se hidrata en el asistente', () => {
    const proposal = generateProposal({ goal: 'HIPERTROFIA', level: 'INTERMEDIATE', daysPerWeek: 4, pool: BUNDLED_POOL });
    const draft = proposalToDraft(proposal);
    const first = proposal.days[0]?.exercises[0];
    const row = draft.dias[0]?.ejercicios[0];
    expect(row).toMatchObject({
      ejercicioId: first?.exerciseId,
      seriesObjetivo: first?.sets,
      repsMin: first?.repsMin,
      repsMax: first?.repsMax,
      rirObjetivo: first?.rir,
      descansoSeg: first?.restSec,
    });
    expect(row?.grupoMuscular).toBeTruthy();
    expect(draft.progresion).toEqual({ activa: true, descargaCada: 5 });
    const state = routineDraftReducer(createInitialState(), { type: 'hidratar', draft, paso: 4 });
    expect(state.draft.nombre).toBe(proposal.name);
    expect(state.sucio).toBe(true);
  });
});

describe('preguntas de Repi', () => {
  it('sin perfil se pregunta lo esencial (5 como máximo) y el tiempo queda como supuesto', () => {
    expect(pendingQuestions({})).toEqual(['goal', 'level', 'days', 'place', 'limits']);
  });
  it('con el perfil completo no se pregunta nada salvo molestias y minutos', () => {
    const known = answersFromProfile({
      primaryGoal: 'GAIN_MUSCLE',
      experienceLevel: 'INTERMEDIATE',
      weeklyFrequency: 4,
      trainingLocation: 'GYM',
    });
    expect(known).toMatchObject({ goal: 'HIPERTROFIA', level: 'INTERMEDIATE', days: 4, place: 'gym' });
    expect(pendingQuestions(known)).toEqual(['limits', 'minutes']);
  });
  it('las limitaciones del perfil solo cuentan con consentimiento de salud', () => {
    expect(answersFromProfile({ limitations: ['RODILLA'], consentHealth: false }).limits).toBeUndefined();
    expect(answersFromProfile({ limitations: ['RODILLA', 'XX'], consentHealth: true }).limits).toEqual(['RODILLA']);
  });
  it('answersToInput llena lo que falta con valores neutros', () => {
    const input = answersToInput({ goal: 'FUERZA', place: 'home' }, BUNDLED_POOL, 2);
    expect(input).toMatchObject({ goal: 'FUERZA', level: 'BEGINNER', daysPerWeek: 3, variantSeed: 2 });
    expect(input.equipment).toContain('mancuernas');
    expect(input.equipment).not.toContain('maquina');
  });
});

describe('sesión de Repi', () => {
  it('flujo: responder, construir, editar, deshacer y otra opción', async () => {
    const { createRepiSession, repiSessionReducer, isRepiReady } = await import('./repi-session');
    let s = createRepiSession({ goal: 'HIPERTROFIA', level: 'INTERMEDIATE', days: 4, place: 'gym' });
    expect(s.questions).toEqual(['limits', 'minutes']);
    s = repiSessionReducer(s, { type: 'answer', id: 'limits', value: [] });
    s = repiSessionReducer(s, { type: 'skip' });
    expect(isRepiReady(s)).toBe(true);
    s = repiSessionReducer(s, { type: 'build', pool: BUNDLED_POOL });
    const first = s.proposal;
    expect(first?.days).toHaveLength(4);
    s = repiSessionReducer(s, { type: 'sets', day: 0, index: 0, delta: 1 });
    expect(s.proposal?.days[0]?.exercises[0]?.sets).toBe((first?.days[0]?.exercises[0]?.sets ?? 0) + 1);
    s = repiSessionReducer(s, { type: 'remove', day: 0, index: 0 });
    expect(s.proposal?.days[0]?.exercises.length).toBe((first?.days[0]?.exercises.length ?? 1) - 1);
    s = repiSessionReducer(s, { type: 'undo' });
    expect(s.undo).toBeNull();
    s = repiSessionReducer(s, { type: 'another', pool: BUNDLED_POOL });
    expect(s.seed).toBe(1);
    expect(s.proposal?.variantSeed).toBe(1);
  });
});
