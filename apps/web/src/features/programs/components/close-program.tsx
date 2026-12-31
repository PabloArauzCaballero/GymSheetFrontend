'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import type { CloseAction, Program, ProgramWeekProgress } from '@gymsheet/types';
import {
  PROGRAM_CLOSE_COPY,
  programCloseButtonLabel,
  programCloseLede,
  programClosePendingNote,
  programClosePrimaryOption,
  summarizeProgramClose,
} from '@gymsheet/domain';
import { ApiError } from '@/shared/api/api-error';
import { Button } from '@/shared/components/ui/button';
import { confirm, notify } from '@/shared/notifications';
import { programKeys, routineV2Keys } from '@/features/routines-v2/keys';
import { programService } from '@/features/routines-v2/services';

/**
 * «¿Qué sigue?» (RF-19, D6): nada se repite solo. Una acción principal (repetir con las
 * cargas nuevas si hubo progreso, si no empezar de nuevo), «Elegir otra rutina» como
 * secundaria y «Terminar programa» como salida discreta y con confirmación. El texto y
 * la cuenta salen de `@gymsheet/domain`, igual que en el móvil.
 */
export function CloseProgram({ program, weeks }: Readonly<{ program: Program; weeks: readonly ProgramWeekProgress[] }>) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const close = useMutation({
    mutationFn: (accion: CloseAction) => programService.close(program.id, accion),
    onSuccess: (result, accion) => {
      const message = PROGRAM_CLOSE_COPY.done[accion];
      if (message) notify.success(message);
      // Se navega primero; las consultas se refrescan por detrás para no dejar el botón «cargando».
      if (accion === 'REPEAT') router.push(result.siguiente ? `/programs/${result.siguiente.id}` : '/routines');
      else if (accion === 'CHOOSE_OTHER') router.push('/routines?tab=publicas');
      else router.push('/routines');
      void queryClient.invalidateQueries({ queryKey: programKeys.all });
      void queryClient.invalidateQueries({ queryKey: routineV2Keys.all });
    },
  });
  const busy = close.isPending ? (close.variables ?? null) : null;
  const summary = summarizeProgramClose(weeks, program.metas);
  const primary = programClosePrimaryOption(summary);
  const note = programClosePendingNote(summary);
  const stopCopy = PROGRAM_CLOSE_COPY.stopConfirm;

  return (
    <section aria-labelledby="close-title" className="panel grid gap-6 p-6" data-testid="close-program">
      <div className="grid gap-1">
        <p className="data-label text-[var(--text-muted)]">{program.rutinaNombre ?? 'Tu programa'}</p>
        <h2 className="text-2xl font-semibold tracking-[-0.02em]" id="close-title">
          {PROGRAM_CLOSE_COPY.title}
        </h2>
        <p className="text-[15px] text-[var(--text-secondary,var(--text-muted))]">{programCloseLede(summary)}</p>
        {note ? <p className="text-sm text-[var(--text-muted)]">{note}</p> : null}
      </div>

      {close.isError ? (
        <p className="rounded-[var(--radius-md)] border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-sm text-[var(--danger-text)]" role="alert">
          {close.error instanceof ApiError && close.error.kind === 'validation' && close.error.message
            ? close.error.message
            : PROGRAM_CLOSE_COPY.errorFallback}
        </p>
      ) : null}

      <div className="grid gap-3 sm:max-w-md">
        <div className="grid gap-1">
          <Button
            aria-describedby="close-primary-hint"
            disabled={busy !== null && busy !== primary.action}
            loading={busy === primary.action}
            onClick={() => close.mutate(primary.action)}
            variant="primary"
          >
            {programCloseButtonLabel(primary.action, primary.label, busy)}
          </Button>
          <p className="px-1 text-sm text-[var(--text-muted)]" id="close-primary-hint">
            {primary.hint}
          </p>
        </div>
        <Button
          disabled={busy !== null && busy !== 'CHOOSE_OTHER'}
          loading={busy === 'CHOOSE_OTHER'}
          onClick={() => close.mutate('CHOOSE_OTHER')}
          variant="secondary"
        >
          {programCloseButtonLabel('CHOOSE_OTHER', PROGRAM_CLOSE_COPY.chooseOther.label, busy)}
        </Button>
        <Button
          className="justify-self-start border-transparent text-[var(--danger-text)] hover:bg-transparent hover:underline"
          disabled={busy !== null}
          loading={busy === 'STOP'}
          onClick={async () => {
            const result = await confirm({
              title: stopCopy.title,
              message: stopCopy.body,
              confirmLabel: stopCopy.confirm,
              cancelLabel: stopCopy.cancel,
              severity: 'danger',
            });
            if (result.confirmed) close.mutate('STOP');
          }}
          size="sm"
          variant="ghost"
        >
          {programCloseButtonLabel('STOP', PROGRAM_CLOSE_COPY.stop.label, busy)}
        </Button>
      </div>
    </section>
  );
}
