import { Redirect } from 'expo-router';
import { env } from '@/config/env';
import { TemplatePickerScreen } from '@/features/routine-builder/template-picker-screen';

/** «Elegir plantilla»: recomendaciones como punto de partida. Tras la bandera `repiBuilder`. */
export default function TemplatePickerRoute() {
  return env.routinesV2 && env.repiBuilder ? <TemplatePickerScreen /> : <Redirect href="/routines/new" />;
}
