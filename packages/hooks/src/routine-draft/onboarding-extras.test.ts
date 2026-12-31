import { describe, expect, it } from 'vitest';
import { extrasFromAnswers, onboardingExtras } from './onboarding-extras';

describe('onboardingExtras', () => {
  it('omite lo vacío', () => {
    expect(onboardingExtras({ consentHealth: false })).toEqual({});
  });
  it('las molestias solo viajan con consentimiento de salud', () => {
    expect(onboardingExtras({ limitations: ['RODILLA'], consentHealth: false })).toEqual({});
    expect(onboardingExtras({ limitations: ['RODILLA'], consentHealth: true })).toEqual({ limitations: ['RODILLA'] });
  });
  it('limita el foco a 3 músculos', () => {
    expect(onboardingExtras({ focus: ['CHEST', 'BACK', 'CORE', 'CALVES'], consentHealth: false }).focusMuscles).toHaveLength(3);
  });
  it('traduce las respuestas de Repi a códigos del perfil', () => {
    expect(
      extrasFromAnswers({ minutes: 45, focus: ['glutes', 'back'], limits: ['HOMBRO'] }, true),
    ).toEqual({ sessionMinutes: 45, limitations: ['HOMBRO'], focusMuscles: ['GLUTES', 'BACK'] });
  });
});
