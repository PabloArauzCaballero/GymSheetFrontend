import { env } from '@/config/env';
import { RoutineStartScreen } from '@/features/routine-builder/routine-start-screen';
import { NameStep } from '@/features/routine-wizard/steps-basic';
import { NewRoutineScreen } from '@/features/routine-legacy/new-routine-screen';

/**
 * Crear rutina. Con `routinesV2` + `repiBuilder` ofrece tres caminos (Repi te la
 * arma · La armo yo · Elegir plantilla); solo con `routinesV2`, el primer paso
 * del asistente; apagada, la pantalla de siempre (un solo formulario).
 */
export default function NewRoutineRoute() {
  if (!env.routinesV2) return <NewRoutineScreen />;
  return env.repiBuilder ? <RoutineStartScreen /> : <NameStep />;
}
