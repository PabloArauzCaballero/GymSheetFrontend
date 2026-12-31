'use client';

import { onboardingSteps } from '@gymsheet/domain';
import { onboardingExtras } from '@gymsheet/hooks';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { notify } from '@/shared/notifications';
import type { FitnessGoal } from '@/shared/api/contracts';
import { queryKeys } from '@/shared/api/query-keys';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent } from '@/shared/components/ui/card';
import { Field } from '@/shared/components/ui/field';
import { Input } from '@/shared/components/ui/input';
import { Select } from '@/shared/components/ui/select';
import { equipmentOptions, goalOptions, preferenceOptions } from '../onboarding-options';
import { onboardingService } from '../services/onboarding-service';
import { ChoiceGroup } from './choice-group';
import { OnboardingConsents } from './onboarding-consents';
import { OnboardingExtras, useOnboardingExtras } from './onboarding-extras';
import { useHealthConsentVersion } from '../hooks/use-health-consent-version';

const today = new Date().toISOString().slice(0, 10);

export type OnboardingState = Awaited<ReturnType<typeof onboardingService.get>>;

/**
 * Las tres preguntas del móvil (`onboardingSteps`, en `@gymsheet/domain`) y
 * el paso de material que la web pregunta aparte.
 */
const STEP_COPY = [
  ...onboardingSteps,
  { title: '¿Con qué material cuentas?', subline: 'Marca lo que tienes. Con eso ajustamos tus ejercicios.' },
] as const;

export function OnboardingForm({ initial }: Readonly<{ initial: OnboardingState }>) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [step, setStep] = useState(Math.min(4, initial.currentStep));
  const [goal, setGoal] = useState<FitnessGoal>(initial.primaryGoal ?? 'GENERAL_HEALTH');
  const [weight, setWeight] = useState(70);
  const [height, setHeight] = useState(initial.height ?? 170);
  const [weightUnit, setWeightUnit] = useState<'KG' | 'LB'>(initial.weightUnit);
  const [heightUnit, setHeightUnit] = useState<'CM' | 'IN'>(initial.heightUnit);
  const [experienceLevel, setExperience] = useState<'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED'>(
    initial.experienceLevel ?? 'BEGINNER',
  );
  const [weeklyFrequency, setFrequency] = useState(initial.weeklyFrequency ?? 3);
  const [trainingLocation, setLocation] = useState<'GYM' | 'HOME' | 'OUTDOORS' | 'MIXED'>(
    initial.trainingLocation ?? 'GYM',
  );
  const [preferences, setPreferences] = useState<string[]>(initial.trainingPreferences);
  const [equipment, setEquipment] = useState<string[]>(initial.availableEquipment);
  const [considerations, setConsiderations] = useState(initial.physicalConsiderations ?? '');
  const [consentHealth, setConsentHealth] = useState(initial.consentHealth);
  const [consentData, setConsentData] = useState(initial.consentData);
  const extras = useOnboardingExtras(initial);
  // Health consent is optional; it is only required once a health datum is written.
  const healthNeeded = considerations.trim().length > 0 || extras.limitations.length > 0;
  const healthVersion = useHealthConsentVersion();
  const save = useMutation({
    mutationFn: async () => {
      if (step === 1) return onboardingService.saveGoals(goal);
      if (step === 2)
        return onboardingService.saveProfile({
          weight,
          weightUnit,
          height,
          heightUnit,
          measuredOn: today,
          idempotencyKey: `onboarding-${today}-${weight}-${weightUnit}`,
        });
      if (step === 3)
        return onboardingService.savePreferences({
          experienceLevel,
          weeklyFrequency,
          trainingLocation,
          trainingPreferences: preferences,
          physicalConsiderations: considerations.trim() || null,
          consentHealth,
          ...(consentHealth && healthVersion.version ? { consentHealthVersion: healthVersion.version } : {}),
          consentData,
          ...onboardingExtras({ ...extras, consentHealth, clearEmpty: true }),
        });
      return onboardingService.saveEquipment(equipment);
    },
    onSuccess: async (result) => {
      queryClient.setQueryData(queryKeys.onboarding, result);
      if (step < 4) setStep(step + 1);
      notify.success('Progreso guardado.');
    },
    onError: (error: Error) => healthVersion.handleError(error),
  });
  const complete = useMutation({
    mutationFn: onboardingService.complete,
    onSuccess: async (result) => {
      queryClient.setQueryData(queryKeys.onboarding, result);
      // New members continue into the optional "Conocer" step while it is pending.
      router.replace(result.socialStep === 'PENDING' ? '/onboarding/conocer' : '/comunidad');
      router.refresh();
    },
    onError: (error: Error) => notify.error(error),
  });
  const valid = step !== 2 || (weight > 0 && height > 0);
  return (
    <main className="mx-auto grid w-full max-w-2xl gap-6 px-4 py-8 sm:py-12">
      {/* Como el móvil: la pregunta es la protagonista de cada paso. */}
      <div className="grid gap-2">
        <div
          aria-label={`Paso ${step} de 4`}
          aria-valuemax={4}
          aria-valuemin={1}
          aria-valuenow={step}
          className="h-1.5 overflow-hidden rounded-full bg-[var(--surface-high)]"
          role="progressbar"
        >
          <div
            className="h-full rounded-full bg-[var(--volt)] transition-[width] duration-[var(--dur-4)] ease-[var(--ease-out)]"
            style={{ width: `${step * 25}%` }}
          />
        </div>
        <h1 className="display-title mt-3">{STEP_COPY[step - 1]?.title ?? 'Configuración'}</h1>
        <p className="t-subhead text-[var(--text-muted)] sm:text-[17px]">{STEP_COPY[step - 1]?.subline}</p>
      </div>
      <Card>
        <CardContent className="grid gap-5">
          {step === 1 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {goalOptions.map((item) => (
                <button
                  aria-pressed={goal === item.value}
                  className={`rounded-lg border p-4 text-left ${goal === item.value ? 'border-[var(--volt)] bg-[color-mix(in_srgb,var(--volt)_14%,transparent)]' : 'border-[var(--border-subtle)]'}`}
                  key={item.value}
                  onClick={() => setGoal(item.value)}
                  type="button"
                >
                  <span className="font-semibold">{item.label}</span>
                  <span className="mt-1 block text-sm text-[var(--text-muted)]">
                    {item.description}
                  </span>
                </button>
              ))}
            </div>
          ) : null}
          {step === 2 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field htmlFor="weight" label="Peso actual">
                <div className="flex gap-2">
                  <Input
                    id="weight"
                    inputMode="decimal"
                    min="1"
                    onChange={(event) => setWeight(event.target.valueAsNumber)}
                    step="0.1"
                    type="number"
                    value={weight}
                  />
                  <Select
                    aria-label="Unidad de peso"
                    onChange={(event) => setWeightUnit(event.target.value as 'KG' | 'LB')}
                    value={weightUnit}
                  >
                    <option>KG</option>
                    <option>LB</option>
                  </Select>
                </div>
              </Field>
              <Field htmlFor="height" label="Altura">
                <div className="flex gap-2">
                  <Input
                    id="height"
                    inputMode="decimal"
                    min="1"
                    onChange={(event) => setHeight(event.target.valueAsNumber)}
                    step="0.1"
                    type="number"
                    value={height}
                  />
                  <Select
                    aria-label="Unidad de altura"
                    onChange={(event) => setHeightUnit(event.target.value as 'CM' | 'IN')}
                    value={heightUnit}
                  >
                    <option>CM</option>
                    <option>IN</option>
                  </Select>
                </div>
              </Field>
            </div>
          ) : null}
          {step === 3 ? (
            <div className="grid gap-5">
              <div className="grid gap-4 sm:grid-cols-3">
                <Field htmlFor="experience" label="Experiencia">
                  <Select
                    id="experience"
                    onChange={(event) =>
                      setExperience(event.target.value as typeof experienceLevel)
                    }
                    value={experienceLevel}
                  >
                    <option value="BEGINNER">Inicial</option>
                    <option value="INTERMEDIATE">Intermedia</option>
                    <option value="ADVANCED">Avanzada</option>
                  </Select>
                </Field>
                <Field htmlFor="frequency" label="Días por semana">
                  <Input
                    id="frequency"
                    max="7"
                    min="1"
                    onChange={(event) => setFrequency(event.target.valueAsNumber)}
                    type="number"
                    value={weeklyFrequency}
                  />
                </Field>
                <Field htmlFor="location" label="Lugar">
                  <Select
                    id="location"
                    onChange={(event) => setLocation(event.target.value as typeof trainingLocation)}
                    value={trainingLocation}
                  >
                    <option value="GYM">Gimnasio</option>
                    <option value="HOME">Casa</option>
                    <option value="OUTDOORS">Exterior</option>
                    <option value="MIXED">Mixto</option>
                  </Select>
                </Field>
              </div>
              <ChoiceGroup
                options={preferenceOptions}
                selected={preferences}
                setSelected={setPreferences}
              />
              <Field htmlFor="considerations" label="Consideraciones físicas (opcional)">
                <Input
                  id="considerations"
                  onChange={(event) => setConsiderations(event.target.value)}
                  value={considerations}
                />
              </Field>
              <OnboardingExtras {...extras} />
              <OnboardingConsents
                consentData={consentData}
                consentHealth={consentHealth}
                healthNeeded={healthNeeded}
                onDataChange={setConsentData}
                onHealthChange={setConsentHealth}
              />
            </div>
          ) : null}
          {step === 4 ? (
            <ChoiceGroup
              options={equipmentOptions}
              selected={equipment}
              setSelected={setEquipment}
            />
          ) : null}
          <div className="flex justify-between gap-3 border-t border-[var(--border-subtle)] pt-5">
            <Button
              disabled={step === 1}
              onClick={() => setStep(Math.max(1, step - 1))}
              variant="ghost"
            >
              <ChevronLeft className="size-4" />
              Atrás
            </Button>
            {step < 4 ? (
              <Button
                disabled={!valid || (step === 3 && (!consentData || (healthNeeded && !consentHealth)))}
                loading={save.isPending}
                onClick={() => save.mutate()}
                variant="primary"
              >
                Guardar y continuar
                <ChevronRight className="size-4" />
              </Button>
            ) : (
              <Button
                loading={save.isPending || complete.isPending}
                onClick={async () => {
                  await save.mutateAsync();
                  complete.mutate();
                }}
                variant="primary"
              >
                <Check className="size-4" />
                Completar
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
