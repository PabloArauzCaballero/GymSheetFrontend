import { z } from 'zod';
import { exerciseVideoSchema } from './core';

/** Cola de revisión de vídeos de YouTube (`GET /admin/exercise-videos`), solo administración. */
export const exerciseVideoReviewSchema = exerciseVideoSchema.extend({
  exerciseId: z.string(),
  exerciseName: z.string().nullable().default(null),
  status: z.enum(['PROPOSED', 'APPROVED', 'REJECTED', 'BROKEN']),
  priority: z.number().int(),
  rejectedReason: z.string().nullable().default(null),
  verifiedAt: z.string().nullable().default(null),
  createdAt: z.string(),
});

export const exerciseVideoReviewPageSchema = z.object({
  items: z.array(exerciseVideoReviewSchema),
  nextCursor: z.string().nullable().default(null),
});
