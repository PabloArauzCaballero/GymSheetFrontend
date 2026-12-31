'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { extrasDifferFromProfile, extrasFromAnswers, type RepiAnswers } from '@gymsheet/hooks';
import { onboardingService } from '@/features/onboarding/services/onboarding-service';
import { queryKeys } from '@/shared/api/query-keys';
import { Button } from '@/shared/components/ui/button';

/**
 * «Guardar en mi perfil»: si lo que respondiste a Repi (tiempo, foco, molestias)
 * el perfil no lo sabía, ofrece guardarlo para no volver a preguntarlo. Es opcional
 * y no aparece si el perfil no está completo o ya coincide.
 */
export function SaveToProfile({ answers }: Readonly<{ answers: RepiAnswers }>) {
  const queryClient = useQueryClient();
  const profile = useQuery({ queryKey: queryKeys.onboarding, queryFn: onboardingService.get, staleTime: 5 * 60 * 1000 });
  const save = useMutation({
    mutationFn: async () => {
      const p = profile.data;
      if (!p?.experienceLevel || !p.weeklyFrequency || !p.trainingLocation) throw new Error('perfil incompleto');
      return onboardingService.savePreferences({
        experienceLevel: p.experienceLevel,
        weeklyFrequency: p.weeklyFrequency,
        trainingLocation: p.trainingLocation,
        trainingPreferences: p.trainingPreferences,
        physicalConsiderations: p.physicalConsiderations ?? null,
        consentHealth: p.consentHealth,
        consentData: p.consentData,
        ...extrasFromAnswers(answers, p.consentHealth),
      });
    },
    onSuccess: (result) => queryClient.setQueryData(queryKeys.onboarding, result),
  });
  const p = profile.data;
  if (!p?.consentData || !p.experienceLevel) return null;
  if (!save.isSuccess && !extrasDifferFromProfile(extrasFromAnswers(answers, p.consentHealth), p)) return null;
  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      {save.isSuccess ? (
        <p aria-live="polite" className="text-[13px] text-[var(--text-muted)]">
          Guardado en tu perfil.
        </p>
      ) : (
        <Button loading={save.isPending} onClick={() => save.mutate()} size="sm" variant="ghost">
          Guardar en mi perfil
        </Button>
      )}
      {save.isError ? (
        <p className="text-[13px] text-[var(--danger-text)]" role="alert">
          No pudimos guardarlo.
        </p>
      ) : null}
    </div>
  );
}
