'use client';

import { ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import {
  WEEKDAY_NAMES,
  WIZARD_STEPS,
  proposalToDraft,
  repiInput,
  type RepiSession,
  type RepiSessionAction,
} from '@gymsheet/hooks';
import {
  alternativesFor,
  type EnginePool,
  type PoolExercise,
} from '@gymsheet/routine-engine';
import { dispatchRoutineDraft } from '@/features/routine-wizard/draft-store';
import { wizardStepPath } from '@/features/routine-wizard/paths';
import { Button, ButtonLink } from '@/shared/components/ui/button';
import { ChoiceChip } from '@/shared/components/ui/choice-chip';
import { Dialog, DialogContent } from '@/shared/components/ui/dialog';
import { ExerciseRow, findRemoved } from './repi-exercise-row';
import { SaveToProfile } from './save-to-profile';

type Dispatch = (action: RepiSessionAction) => void;

const REVIEW_STEP = WIZARD_STEPS.findIndex((step) => step.id === 'revision');
const DAYS_STEP = WIZARD_STEPS.findIndex((step) => step.id === 'dias');

export function Proposal({
  session,
  dispatch,
  pool,
}: Readonly<{ session: RepiSession; dispatch: Dispatch; pool: EnginePool }>) {
  const router = useRouter();
  const proposal = session.proposal;
  const [why, setWhy] = useState<string | null>(null);
  const [swap, setSwap] = useState<{ day: number; index: number } | null>(null);
  const [discarding, setDiscarding] = useState(false);
  const alternatives = useMemo<PoolExercise[]>(
    () =>
      proposal && swap
        ? alternativesFor(repiInput(session, pool), proposal, swap.day, swap.index, 5)
        : [],
    [proposal, swap, session, pool],
  );
  const hasUndo = session.undo !== null;
  useEffect(() => {
    if (!hasUndo) return;
    const timer = setTimeout(() => dispatch({ type: 'clearUndo' }), 6000);
    return () => clearTimeout(timer);
  }, [hasUndo, session.undo, dispatch]);
  if (!proposal) return null;
  const accept = () => {
    dispatchRoutineDraft({ type: 'hidratar', draft: proposalToDraft(proposal), paso: REVIEW_STEP });
    router.push(wizardStepPath(REVIEW_STEP));
  };
  const useAsBase = () => {
    dispatchRoutineDraft({ type: 'hidratar', draft: proposalToDraft(proposal), paso: DAYS_STEP });
    router.push(wizardStepPath(DAYS_STEP));
  };
  const blank = () => {
    dispatchRoutineDraft({ type: 'reiniciar' });
    router.push(wizardStepPath(0));
  };
  const minutes = Math.max(...proposal.days.map((day) => day.estimatedMinutes));
  const removed = session.undo ? findRemoved(session.undo, proposal) : null;
  const selected = proposal.rationale.find((entry) => entry.code === why);
  return (
    <div className="mx-auto grid w-full max-w-3xl grid-cols-[minmax(0,1fr)] gap-6">
      <div>
        <ButtonLink href="/routines/new" variant="ghost">
          <ArrowLeft className="size-4" />
          Volver
        </ButtonLink>
      </div>
      <header className="grid gap-2">
        <h1 className="display-title">{proposal.name}</h1>
        <p className="text-[15px] text-[var(--text-muted)]">
          {`${proposal.days.length} días · ${proposal.weeks} semanas · unos ${minutes} min por sesión`}
        </p>
      </header>
      {proposal.warnings.map((warning) => (
        <p
          className="rounded-[var(--radius-lg)] bg-[var(--surface-low)] p-4 text-[15px] text-[var(--text-secondary,var(--text))]"
          key={warning}
          role="alert"
        >
          {warning}
        </p>
      ))}
      <section aria-label="Por qué la armé así" className="grid gap-2">
        <h2 className="text-[13px] font-semibold text-[var(--text-muted)]">Por qué la armé así</h2>
        <div className="flex flex-wrap gap-2">
          {proposal.rationale.map((entry) => (
            <ChoiceChip
              data-testid={`why-${entry.code}`}
              key={entry.code}
              onClick={() => setWhy((current) => (current === entry.code ? null : entry.code))}
              selected={why === entry.code}
            >
              {entry.title}
            </ChoiceChip>
          ))}
        </div>
        {selected ? (
          <p className="rounded-[var(--radius-lg)] bg-[var(--surface-low)] p-4 text-[15px] leading-6">
            {selected.text}
          </p>
        ) : null}
      </section>
      {proposal.days.map((day, dayIndex) => (
        <section
          aria-label={`${WEEKDAY_NAMES[day.weekday]} · ${day.label}`}
          className="grid gap-2"
          key={`${day.weekday}-${day.label}`}
        >
          <div className="flex items-baseline justify-between">
            <h2 className="text-[18px] font-semibold">{`${WEEKDAY_NAMES[day.weekday]} · ${day.label}`}</h2>
            <span className="text-[13px] text-[var(--text-muted)]">{`${day.estimatedMinutes} min`}</span>
          </div>
          <ul className="divide-y divide-[var(--border-subtle)] rounded-[var(--radius-xl)] bg-[var(--surface-low)] px-4">
            {day.exercises.map((item, index) => (
              <ExerciseRow
                day={dayIndex}
                dispatch={dispatch}
                index={index}
                item={item}
                key={`${item.exerciseId}-${index}`}
                onSwap={() => setSwap({ day: dayIndex, index })}
              />
            ))}
            {day.exercises.length === 0 ? (
              <li className="py-4 text-[15px] text-[var(--text-muted)]">
                Este día quedó sin ejercicios. Usa «Otra opción» o quítalo al revisar.
              </li>
            ) : null}
          </ul>
        </section>
      ))}
      <SaveToProfile answers={session.answers} />
      <div className="flex justify-center">
        <Button data-testid="repi-discard" onClick={() => setDiscarding(true)} variant="ghost">
          Descartar y armarla yo
        </Button>
      </div>
      <div
        aria-label="Acciones de la propuesta"
        className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 grid gap-2 rounded-[var(--radius-lg)] lg:bottom-0 lg:rounded-b-none lg:rounded-t-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--surface-low)] px-4 py-3 lg:border-b-0"
        data-testid="repi-actions"
        role="region"
      >
        <p aria-live="polite" className="sr-only" role="status">
          {removed ? `Quitaste ${removed}` : ''}
        </p>
        {removed ? (
          <div className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] bg-[var(--surface-highest)] pl-4">
            <p aria-hidden className="truncate text-[15px]">{`Quitaste ${removed}`}</p>
            <Button
              data-testid="undo-remove"
              onClick={() => dispatch({ type: 'undo' })}
              size="sm"
              variant="ghost"
            >
              Deshacer
            </Button>
          </div>
        ) : null}
        <div className="grid grid-cols-2 gap-2">
          <Button
            data-testid="repi-another"
            onClick={() => dispatch({ type: 'another', pool })}
            variant="secondary"
          >
            Otra opción
          </Button>
          <Button data-testid="repi-accept" onClick={accept} variant="primary">
            Aceptar rutina
          </Button>
        </div>
      </div>
      <Dialog onOpenChange={(open) => !open && setSwap(null)} open={swap !== null}>
        <DialogContent title="Cambiar por">
          <ul className="grid gap-2">
            {alternatives.map((option) => (
              <li key={option.id}>
                <button
                  className="min-h-14 w-full rounded-[var(--radius-lg)] bg-[var(--surface-low)] px-4 text-left text-[17px] font-semibold hover:bg-[var(--surface)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--volt)]"
                  onClick={() => {
                    if (swap)
                      dispatch({
                        type: 'swap',
                        day: swap.day,
                        index: swap.index,
                        exercise: option,
                      });
                    setSwap(null);
                  }}
                  type="button"
                >
                  {option.nameEs}
                </button>
              </li>
            ))}
            {alternatives.length === 0 ? (
              <li className="text-[15px] text-[var(--text-muted)]">
                No hay otra opción con tu material y tus molestias.
              </li>
            ) : null}
          </ul>
        </DialogContent>
      </Dialog>
      <Dialog onOpenChange={setDiscarding} open={discarding}>
        <DialogContent description="¿Cómo quieres seguir?" title="Descartar la propuesta">
          <div className="grid gap-2">
            <Button onClick={useAsBase} variant="primary">
              Usar esta como base
            </Button>
            <Button onClick={blank} variant="secondary">
              Empezar en blanco
            </Button>
            <Button onClick={() => setDiscarding(false)} variant="ghost">
              Cancelar
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
