import { Redirect } from 'expo-router';
import { env } from '@/config/env';
import { NameStep } from '@/features/routine-wizard/steps-basic';

/** «La armo yo»: el primer paso del asistente manual (nombre). */
export default function ManualRoutineRoute() {
  return env.routinesV2 ? <NameStep /> : <Redirect href="/routines/new" />;
}
