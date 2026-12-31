import { Redirect } from 'expo-router';
import { env } from '@/config/env';
import { RepiBuilderScreen } from '@/features/routine-builder/repi-builder-screen';

/** «Repi te la arma»: preguntas de un toque y una propuesta editable. Tras la bandera `repiBuilder`. */
export default function RepiBuilderRoute() {
  return env.routinesV2 && env.repiBuilder ? <RepiBuilderScreen /> : <Redirect href="/routines/new" />;
}
