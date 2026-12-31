import { Minus, Plus, Trash2 } from 'lucide-react';
import type { RepiSession, RepiSessionAction } from '@gymsheet/hooks';
import type { ProposalExercise } from '@gymsheet/routine-engine';
import { Button } from '@/shared/components/ui/button';

type Dispatch = (action: RepiSessionAction) => void;

function restLabel(seconds: number): string {
  return seconds >= 120 && seconds % 60 === 0 ? `${seconds / 60} min` : `${seconds} s`;
}

export function ExerciseRow({
  item,
  day,
  index,
  dispatch,
  onSwap,
}: Readonly<{
  item: ProposalExercise;
  day: number;
  index: number;
  dispatch: Dispatch;
  onSwap: () => void;
}>) {
  return (
    <li className="grid gap-1 py-3" data-testid={`exercise-${day}-${index}`}>
      <p className="text-[16px] font-semibold">{item.nameEs}</p>
      <p className="text-[13px] text-[var(--text-muted)]">
        {`${item.repsMin}-${item.repsMax} repeticiones · RIR ${item.rir} · descanso ${restLabel(item.restSec)}`}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center">
          <Button
            aria-label={`Una serie menos de ${item.nameEs}`}
            disabled={item.sets <= 1}
            onClick={() => dispatch({ type: 'sets', day, index, delta: -1 })}
            size="icon"
            variant="ghost"
          >
            <Minus className="size-4" />
          </Button>
          <span aria-live="polite" className="min-w-[76px] text-center text-[15px] font-semibold">
            {`${item.sets} ${item.sets === 1 ? 'serie' : 'series'}`}
          </span>
          <Button
            aria-label={`Una serie más de ${item.nameEs}`}
            disabled={item.sets >= 8}
            onClick={() => dispatch({ type: 'sets', day, index, delta: 1 })}
            size="icon"
            variant="ghost"
          >
            <Plus className="size-4" />
          </Button>
        </div>
        <div className="flex items-center">
          <Button
            aria-label={`Cambiar ${item.nameEs}`}
            className="text-[var(--text-muted)]"
            data-testid={`swap-${day}-${index}`}
            onClick={onSwap}
            size="sm"
            variant="ghost"
          >
            Cambiar
          </Button>
          <Button
            aria-label={`Quitar ${item.nameEs}`}
            data-testid={`remove-${day}-${index}`}
            onClick={() => dispatch({ type: 'remove', day, index })}
            size="icon"
            variant="ghost"
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      </div>
    </li>
  );
}

export function findRemoved(
  before: NonNullable<RepiSession['proposal']>,
  after: NonNullable<RepiSession['proposal']>,
): string | null {
  for (let d = 0; d < before.days.length; d += 1) {
    const prev = before.days[d]?.exercises ?? [];
    const next = after.days[d]?.exercises ?? [];
    if (prev.length !== next.length) {
      return prev.find((item, i) => next[i]?.exerciseId !== item.exerciseId)?.nameEs ?? null;
    }
  }
  return null;
}

