import { describe, expect, it } from 'vitest';
import { extrasDifferFromProfile, extrasFromAnswers, onboardingExtras } from './onboarding-extras';

describe('onboardingExtras', () => {
  it('omite lo vacío', () => {
    expect(onboardingExtras({ consentHealth: false })).toEqual({});
  });
  it('las molestias solo viajan con consentimiento de salud', () => {
    expect(onboardingExtras({ limitations: ['RODILLA'], consentHealth: false })).toEqual({});
    expect(onboardingExtras({ limitations: ['RODILLA'], consentHealth: true })).toEqual({ limitations: ['RODILLA'] });
  });
  it('con clearEmpty los campos vacíos viajan como null para borrar lo guardado', () => {
    expect(onboardingExtras({ consentHealth: true, clearEmpty: true })).toEqual({
      sessionMinutes: null, limitations: null, focusMuscles: null,
    });
    expect(onboardingExtras({ minutes: 30, limitations: [], focus: ['CHEST'], consentHealth: true, clearEmpty: true })).toEqual({
      sessionMinutes: 30, limitations: null, focusMuscles: ['CHEST'],
    });
    expect(onboardingExtras({ limitations: ['RODILLA'], consentHealth: false, clearEmpty: true }).limitations).toBeNull();
  });
  it('limita el foco a 3 músculos', () => {
    expect(onboardingExtras({ focus: ['CHEST', 'BACK', 'CORE', 'CALVES'], consentHealth: false }).focusMuscles).toHaveLength(3);
  });
  it('traduce las respuestas de Repi a códigos del perfil', () => {
    expect(
      extrasFromAnswers({ minutes: 45, focus: ['glutes', 'back'], limits: ['HOMBRO'] }, true),
    ).toEqual({ sessionMinutes: 45, limitations: ['HOMBRO'], focusMuscles: ['GLUTES', 'BACK'] });
  });

  it('detecta si Repi aprendió algo nuevo del perfil', () => {
    expect(extrasDifferFromProfile({ sessionMinutes: 45 }, { sessionMinutes: 45 })).toBe(false);
    expect(extrasDifferFromProfile({ sessionMinutes: 60 }, { sessionMinutes: 45 })).toBe(true);
    expect(extrasDifferFromProfile({ focusMuscles: ['BACK', 'CHEST'] }, { focusMuscles: ['CHEST', 'BACK'] })).toBe(false);
    expect(extrasDifferFromProfile({}, {})).toBe(false);
  });
});
