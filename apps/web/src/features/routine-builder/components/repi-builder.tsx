'use client';

import { useQuery } from '@tanstack/react-query';
import { useEffect, useReducer } from 'react';
import {
  answersFromProfile,
  createRepiSession,
  isPoolEmpty,
  isRepiReady,
  repiSessionReducer,
  type RepiAnswers,
} from '@gymsheet/hooks';
import type { EnginePool } from '@gymsheet/routine-engine';
import { onboardingService } from '@/features/onboarding/services/onboarding-service';
import { queryKeys } from '@/shared/api/query-keys';
import { Button, ButtonLink } from '@/shared/components/ui/button';
import { useEnginePool } from '../use-engine-pool';
import { Proposal } from './repi-proposal';
import { Question } from './repi-questions';

function Thinking() {
  return (
    <p
      aria-live="polite"
      className="mx-auto py-24 text-center text-[15px] text-[var(--text-muted)]"
    >
      Repi está pensando tu rutina…
    </p>
  );
}

function Flow({
  known,
  pool,
  poolFailed,
  retry,
}: Readonly<{
  known: RepiAnswers;
  pool: EnginePool | undefined;
  poolFailed: boolean;
  retry: () => void;
}>) {
  const [session, dispatch] = useReducer(repiSessionReducer, known, createRepiSession);
  const ready = isRepiReady(session);
  useEffect(() => {
    if (ready && pool && !isPoolEmpty(pool) && !session.proposal) dispatch({ type: 'build', pool });
  }, [ready, pool, session.proposal]);

  const empty = isPoolEmpty(pool);
  if (ready && (poolFailed || empty)) {
    return (
      <div className="mx-auto grid max-w-xl gap-4 py-12">
        <h1 className="display-title">{empty ? 'Aún no podemos armarla' : 'Algo falló'}</h1>
        <p className="text-[15px] text-[var(--text-muted)]">
          {empty
            ? 'Todavía no tenemos ejercicios listos para armar tu rutina. Inténtalo de nuevo en un rato o ármala tú.'
            : 'No pudimos cargar los ejercicios. Revisa tu conexión.'}
        </p>
        <Button onClick={retry} variant="primary">
          Reintentar
        </Button>
        <ButtonLink href="/routines/new/nombre" variant="ghost">
          La armo yo
        </ButtonLink>
      </div>
    );
  }
  const current = session.questions[session.step];
  if (!ready && current) return <Question dispatch={dispatch} id={current} session={session} />;
  if (session.proposal && pool && !empty)
    return <Proposal dispatch={dispatch} pool={pool} session={session} />;
  return <Thinking />;
}

/** «Repi te la arma»: preguntas de un toque (solo lo que el perfil no sabe) y propuesta editable. */
export function RepiBuilder() {
  const pool = useEnginePool();
  const profile = useQuery({
    queryKey: queryKeys.onboarding,
    queryFn: onboardingService.get,
    staleTime: 5 * 60 * 1000,
  });
  // El perfil responde parte de las preguntas: se espera a que llegue (o falle) y entonces arranca el flujo.
  if (profile.isPending) return <Thinking />;
  return (
    <Flow
      known={profile.data ? answersFromProfile(profile.data) : {}}
      poolFailed={pool.isError}
      pool={pool.data}
      retry={() => void pool.refetch()}
    />
  );
}
