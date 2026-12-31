'use client';

import { useQuery } from '@tanstack/react-query';
import { parseEnginePool } from '@gymsheet/routine-engine';
import { exerciseService } from '@/features/exercises/services/exercise-service';

/**
 * Pool curado del motor de Repi. Cambia solo al re-sembrar el catálogo, así que
 * se cachea una hora y el backend responde 304 (ETag) mientras no cambie.
 */
export function useEnginePool() {
  return useQuery({
    queryKey: ['exercises', 'engine-pool'],
    queryFn: async () => parseEnginePool(await exerciseService.enginePool()),
    staleTime: 60 * 60 * 1000,
  });
}
