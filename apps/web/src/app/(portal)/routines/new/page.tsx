import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { RoutineStart } from '@/features/routine-builder/components/routine-start';
import { publicEnv } from '@/shared/config/public-env';
import { requireSession } from '@/shared/server/session';

export const metadata: Metadata = { title: 'Crear rutina' };

/**
 * Crear rutina. Con `routinesV2` + `repiBuilder` ofrece tres caminos (Repi te la
 * arma · La armo yo · Elegir plantilla); solo con `routinesV2` empieza el
 * asistente por pasos; apagada, la creación sigue siendo el diálogo de la lista.
 */
export default async function NewRoutinePage() {
  if (!publicEnv.routinesV2) redirect('/routines');
  if (!publicEnv.repiBuilder) redirect('/routines/new/nombre');
  await requireSession();
  return <RoutineStart />;
}
