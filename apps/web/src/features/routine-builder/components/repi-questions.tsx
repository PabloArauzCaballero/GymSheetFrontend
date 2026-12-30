'use client';

import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import {
  REPI_DAYS_OPTIONS,
  REPI_GOAL_OPTIONS,
  REPI_LEVEL_OPTIONS,
  REPI_LIMIT_OPTIONS,
  REPI_MINUTES_OPTIONS,
  REPI_PLACE_OPTIONS,
  REPI_QUESTION_TITLES,
  type RepiOption,
  type RepiQuestionId,
  type RepiSession,
  type RepiSessionAction,
} from '@gymsheet/hooks';
import type { Limitation } from '@gymsheet/routine-engine';
import { Button, ButtonLink } from '@/shared/components/ui/button';
import { ChoiceChip } from '@/shared/components/ui/choice-chip';

type Dispatch = (action: RepiSessionAction) => void;


function SingleChoice<T extends string | number>({
  options,
  onPick,
  prefix,
}: Readonly<{ options: RepiOption<T>[]; onPick: (value: T) => void; prefix: string }>) {
  return (
    <div className="grid gap-2">
      {options.map((option) => (
        <button
          className="grid min-h-14 gap-0.5 rounded-[var(--radius-lg)] bg-[var(--surface-low)] px-4 py-3 text-left transition-colors duration-[var(--dur-1)] hover:bg-[var(--surface)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--volt)]"
          data-testid={`${prefix}-${option.value}`}
          key={String(option.value)}
          onClick={() => onPick(option.value)}
          type="button"
        >
          <span className="text-[17px] font-semibold">{option.label}</span>
          {option.hint ? <span className="text-[13px] text-[var(--text-muted)]">{option.hint}</span> : null}
        </button>
      ))}
    </div>
  );
}

function CompactChoice<T extends string | number>({
  options,
  onPick,
  prefix,
}: Readonly<{ options: RepiOption<T>[]; onPick: (value: T) => void; prefix: string }>) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => (
        <ChoiceChip
          data-testid={`${prefix}-${option.value}`}
          key={String(option.value)}
          onClick={() => onPick(option.value)}
          selected={false}
        >
          {option.label}
        </ChoiceChip>
      ))}
    </div>
  );
}

function LimitsQuestion({ onDone }: Readonly<{ onDone: (value: Limitation[]) => void }>) {
  const [picked, setPicked] = useState<Limitation[]>([]);
  return (
    <div className="grid gap-4">
      <p className="text-[13px] text-[var(--text-muted)]">
        Solo se usa para esta propuesta. No se guarda en tu perfil.
      </p>
      <div className="flex flex-wrap gap-2">
        {REPI_LIMIT_OPTIONS.map((option) => (
          <ChoiceChip
            data-testid={`limits-${option.value}`}
            key={option.value}
            onClick={() =>
              setPicked((current) =>
                current.includes(option.value)
                  ? current.filter((value) => value !== option.value)
                  : [...current, option.value],
              )
            }
            selected={picked.includes(option.value)}
          >
            {option.label}
          </ChoiceChip>
        ))}
      </div>
      <Button data-testid="limits-done" onClick={() => onDone(picked)} variant="primary">
        {picked.length === 0 ? 'No tengo ninguna' : 'Continuar'}
      </Button>
    </div>
  );
}

export function Question({ id, session, dispatch }: Readonly<{ id: RepiQuestionId; session: RepiSession; dispatch: Dispatch }>) {
  const answer = (value: never) => dispatch({ type: 'answer', id, value });
  return (
    <div className="mx-auto grid w-full max-w-xl grid-cols-[minmax(0,1fr)] gap-6">
      <div>
        {session.step > 0 ? (
          <Button onClick={() => dispatch({ type: 'back' })} variant="ghost">
            <ArrowLeft className="size-4" />
            Anterior
          </Button>
        ) : (
          <ButtonLink href="/routines/new" variant="ghost">
            <ArrowLeft className="size-4" />
            Volver
          </ButtonLink>
        )}
      </div>
      <header className="grid gap-2">
        <p className="text-[13px] font-semibold text-[var(--text-muted)]">
          {`Pregunta ${session.step + 1} de ${session.questions.length}`}
        </p>
        <h1 className="display-title">{REPI_QUESTION_TITLES[id]}</h1>
      </header>
      {id === 'goal' ? <SingleChoice onPick={(v) => answer(v as never)} options={REPI_GOAL_OPTIONS} prefix="goal" /> : null}
      {id === 'level' ? <SingleChoice onPick={(v) => answer(v as never)} options={REPI_LEVEL_OPTIONS} prefix="level" /> : null}
      {id === 'place' ? <SingleChoice onPick={(v) => answer(v as never)} options={REPI_PLACE_OPTIONS} prefix="place" /> : null}
      {id === 'days' ? <CompactChoice onPick={(v) => answer(v as never)} options={REPI_DAYS_OPTIONS} prefix="days" /> : null}
      {id === 'minutes' ? <CompactChoice onPick={(v) => answer(v as never)} options={REPI_MINUTES_OPTIONS} prefix="minutes" /> : null}
      {id === 'limits' ? <LimitsQuestion onDone={(v) => answer(v as never)} /> : null}
      <div>
        <Button data-testid="repi-skip" onClick={() => dispatch({ type: 'skip' })} variant="ghost">
          Saltar
        </Button>
      </div>
    </div>
  );
}
