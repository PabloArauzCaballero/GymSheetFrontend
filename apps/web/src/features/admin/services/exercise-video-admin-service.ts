import { apiRequest } from '@/shared/api/api-client';
import type { ExerciseVideoReview, ExerciseVideoReviewPage, ExerciseVideoStatus } from '@/shared/api/contracts';
import { exerciseVideoReviewPageSchema, exerciseVideoReviewSchema } from '@/shared/api/schemas';

/** Cola de revisión de vídeos de YouTube (solo SYSTEM_ADMIN en el backend). */
export const exerciseVideoAdminService = {
  list: (status: ExerciseVideoStatus, cursor?: string | null): Promise<ExerciseVideoReviewPage> => {
    const query = new URLSearchParams({ status, limit: '30' });
    if (cursor) query.set('cursor', cursor);
    return apiRequest(`/admin/exercise-videos?${query.toString()}`, exerciseVideoReviewPageSchema);
  },
  approve: (id: string): Promise<ExerciseVideoReview> =>
    apiRequest(`/admin/exercise-videos/${id}/approve`, exerciseVideoReviewSchema, { method: 'POST', body: {} }),
  reject: (id: string, reason?: string): Promise<ExerciseVideoReview> =>
    apiRequest(`/admin/exercise-videos/${id}/reject`, exerciseVideoReviewSchema, {
      method: 'POST',
      body: reason ? { reason } : {},
    }),
};
