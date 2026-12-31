import { describe, expect, it } from 'vitest';
import { exerciseVideoReviewPageSchema, exerciseVideoSchema } from '@gymsheet/schemas';

const ok = { id: 'a', videoId: 'dQw4w9WgXcQ', language: 'es', channelName: 'C', channelUrl: 'https://www.youtube.com/@c' };

describe('exerciseVideoSchema', () => {
  it('rellena los opcionales y rechaza ids o enlaces peligrosos', () => {
    expect(exerciseVideoSchema.parse(ok)).toMatchObject({ title: null, startSeconds: null, endSeconds: null });
    expect(exerciseVideoSchema.safeParse({ ...ok, videoId: '../../x' }).success).toBe(false);
    expect(exerciseVideoSchema.safeParse({ ...ok, channelUrl: 'javascript:alert(1)' }).success).toBe(false);
    expect(exerciseVideoSchema.safeParse({ ...ok, channelUrl: 'http://www.youtube.com/@c' }).success).toBe(false);
  });

  it('la cola acepta la página del backend con cursor', () => {
    const page = exerciseVideoReviewPageSchema.parse({
      items: [{ ...ok, exerciseId: 'e', exerciseName: 'S', status: 'PROPOSED', priority: 100, createdAt: 'x' }],
      nextCursor: null,
    });
    expect(page.items[0]?.rejectedReason).toBeNull();
  });
});
