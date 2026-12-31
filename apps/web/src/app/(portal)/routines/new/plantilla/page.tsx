import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { TemplatePicker } from '@/features/routine-builder/components/template-picker';
import { publicEnv } from '@/shared/config/public-env';
import { requireSession } from '@/shared/server/session';

export const metadata: Metadata = { title: 'Elegir plantilla' };

/** «Elegir plantilla»: las recomendaciones del backend como punto de partida, tras la bandera `repiBuilder`. */
export default async function TemplatePickerPage() {
  await requireSession();
  if (!publicEnv.routinesV2 || !publicEnv.repiBuilder) notFound();
  return <TemplatePicker />;
}
