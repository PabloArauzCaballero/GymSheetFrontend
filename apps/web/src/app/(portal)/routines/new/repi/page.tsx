import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { RepiBuilder } from '@/features/routine-builder/components/repi-builder';
import { publicEnv } from '@/shared/config/public-env';
import { requireSession } from '@/shared/server/session';

export const metadata: Metadata = { title: 'Repi te la arma' };

/** «Repi te la arma»: preguntas de un toque y una propuesta editable, tras la bandera `repiBuilder`. */
export default async function RepiBuilderPage() {
  await requireSession();
  if (!publicEnv.routinesV2 || !publicEnv.repiBuilder) notFound();
  return <RepiBuilder />;
}
