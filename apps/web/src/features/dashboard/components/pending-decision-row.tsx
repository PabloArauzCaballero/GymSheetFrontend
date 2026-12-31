import type { Program } from '@gymsheet/types';
import { ListCard, NavRow } from '@/shared/components/mobile/nav-row';

/**
 * Programa que el worker cerró y espera «¿Qué sigue?». Es una fila de aviso,
 * no el «hoy»: ya terminó, así que no ofrece días ni empezar entreno.
 */
export function PendingDecisionRow({ program }: { program: Program | null | undefined }) {
  if (!program) return null;
  return (
    <ListCard data-testid="pending-decision">
      <NavRow
        href={`/programs/${program.id}`}
        subtitle="Decide si lo repites o eliges otra rutina."
        title={program.rutinaNombre ? `Terminó ${program.rutinaNombre}` : 'Terminó tu programa'}
      />
    </ListCard>
  );
}
