import { act, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ExerciseVideo } from '@/shared/api/contracts';
import { YoutubePlayer } from './youtube-player';

function video(overrides: Partial<ExerciseVideo>): ExerciseVideo {
  return {
    id: 'a',
    videoId: 'dQw4w9WgXcQ',
    language: 'es',
    title: null,
    channelName: 'Canal Uno',
    channelUrl: 'https://www.youtube.com/@uno',
    startSeconds: null,
    endSeconds: null,
    ...overrides,
  };
}

function fail(code: number) {
  const frame = document.querySelector('iframe');
  act(() => {
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: 'https://www.youtube-nocookie.com',
        source: frame?.contentWindow ?? null,
        data: JSON.stringify({ event: 'onError', info: code }),
      }),
    );
  });
}

describe('YoutubePlayer', () => {
  it('incrusta en youtube-nocookie sin autoplay, con crédito enlazado', () => {
    render(<YoutubePlayer exerciseName="Sentadilla" videos={[video({})]} />);
    const frame = screen.getByTitle('Vídeo tutorial de Sentadilla');
    expect(frame.getAttribute('src')).toMatch(/^https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?/u);
    expect(frame.getAttribute('src')).not.toContain('autoplay');
    expect(frame.getAttribute('referrerpolicy')).toBe('strict-origin-when-cross-origin');
    const credit = screen.getByRole('link', { name: 'Vídeo de Canal Uno en YouTube' });
    expect(credit.getAttribute('href')).toBe('https://www.youtube.com/@uno');
    expect(screen.queryByText('En inglés')).toBeNull();
  });

  it('avisa «En inglés» y pone el español primero', () => {
    render(<YoutubePlayer exerciseName="Press" videos={[video({ id: 'en', videoId: 'aaaaaaaaaaa', language: 'en', channelName: 'English' }), video({ id: 'es' })]} />);
    expect(screen.getByRole('link', { name: 'Vídeo de Canal Uno en YouTube' })).toBeTruthy();
    expect(screen.queryByText('En inglés')).toBeNull();
  });

  it('ante un error de incrustación pasa al siguiente vídeo y, agotados, ofrece abrirlo en YouTube', () => {
    render(<YoutubePlayer exerciseName="Press" videos={[video({ id: 'es' }), video({ id: 'en', videoId: 'bbbbbbbbbbb', language: 'en', channelName: 'English' })]} />);
    fail(153);
    expect(screen.getByTitle('Vídeo tutorial de Press').getAttribute('src')).toContain('/embed/bbbbbbbbbbb');
    expect(screen.getByText('En inglés')).toBeTruthy();
    fail(101);
    expect(screen.queryByTitle('Vídeo tutorial de Press')).toBeNull();
    expect(screen.getByRole('link', { name: /Verlo en YouTube/u }).getAttribute('href')).toBe('https://www.youtube.com/watch?v=bbbbbbbbbbb');
  });

  it('ignora mensajes de otros orígenes', () => {
    render(<YoutubePlayer exerciseName="Press" videos={[video({}), video({ id: 'x', videoId: 'ccccccccccc' })]} />);
    act(() => {
      window.dispatchEvent(new MessageEvent('message', { origin: 'https://evil.example', data: JSON.stringify({ event: 'onError', info: 153 }) }));
    });
    expect(screen.getByTitle('Vídeo tutorial de Press').getAttribute('src')).toContain('/embed/dQw4w9WgXcQ');
  });

  it('ignora mensajes que no vienen de su iframe', () => {
    render(<YoutubePlayer exerciseName="Press" videos={[video({}), video({ id: 'x', videoId: 'ccccccccccc' })]} />);
    act(() => {
      window.dispatchEvent(new MessageEvent('message', { origin: 'https://www.youtube-nocookie.com', source: window, data: JSON.stringify({ event: 'onError', info: 153 }) }));
    });
    expect(screen.getByTitle('Vídeo tutorial de Press').getAttribute('src')).toContain('/embed/dQw4w9WgXcQ');
  });
});
