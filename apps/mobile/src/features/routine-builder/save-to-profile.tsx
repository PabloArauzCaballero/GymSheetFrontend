import { View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { extrasDifferFromProfile, extrasFromAnswers, type RepiAnswers } from '@gymsheet/hooks';
import { onboardingService } from '@/api/services';
import { Text } from '@/components/text';
import { Button } from '@/components/ui';
import { minTouchTarget } from '@/theme';

const PROFILE_KEY = ['onboarding'];

/**
 * «Guardar en mi perfil»: si lo que respondiste a Repi (tiempo, foco, molestias)
 * el perfil no lo sabía, ofrece guardarlo para no volver a preguntarlo. Opcional;
 * no aparece si el perfil no está completo o ya coincide.
 */
export function SaveToProfile({ answers }: { answers: RepiAnswers }) {
  const queryClient = useQueryClient();
  const profile = useQuery({ queryKey: PROFILE_KEY, queryFn: onboardingService.get, staleTime: 5 * 60 * 1000 });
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
    onSuccess: (result) => queryClient.setQueryData(PROFILE_KEY, result),
  });
  const p = profile.data;
  if (!p?.consentData || !p.experienceLevel) return null;
  if (!save.isSuccess && !extrasDifferFromProfile(extrasFromAnswers(answers, p.consentHealth), p)) return null;
  return (
    <View style={{ alignItems: 'center' }}>
      {save.isSuccess ? (
        <Text accessibilityLiveRegion="polite" tone="muted" variant="footnote">Guardado en tu perfil.</Text>
      ) : (
        <Button
          disabled={save.isPending}
          label="Guardar en mi perfil"
          onPress={() => save.mutate()}
          style={{ minHeight: minTouchTarget }}
          testID="repi-save-profile"
          variant="ghost"
        />
      )}
      {save.isError ? (
        <Text accessibilityRole="alert" tone="warning" variant="footnote">No pudimos guardarlo.</Text>
      ) : null}
    </View>
  );
}
