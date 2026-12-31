import { describe, expect, it } from 'vitest';
import {
  isYoutubeUnplayableError,
  nextYoutubeVideoIndex,
  orderExerciseVideos,
  parseYoutubeWebViewMessage,
  youtubeCreditText,
  youtubeEmbedHtml,
  youtubeEmbedUrl,
  youtubeLanguageNotice,
  youtubeWatchUrl,
} from './exercise-youtube';

const video = { videoId: 'dQw4w9WgXcQ', language: 'es', channelName: 'Canal', channelUrl: 'https://www.youtube.com/@c' } as const;

describe('youtubeEmbedUrl', () => {
  it('usa youtube-nocookie, nunca autoplay, y acota el tramo', () => {
    const url = new URL(youtubeEmbedUrl({ ...video, startSeconds: 12, endSeconds: 40 }, { origin: 'https://repp.example/algo' }) ?? '');
    expect(url.origin).toBe('https://www.youtube-nocookie.com');
    expect(url.pathname).toBe('/embed/dQw4w9WgXcQ');
    expect(url.searchParams.has('autoplay')).toBe(false);
    expect(url.searchParams.get('start')).toBe('12');
    expect(url.searchParams.get('end')).toBe('40');
    expect(url.searchParams.get('origin')).toBe('https://repp.example');
  });

  it('descarta un origen que no es https y un id inválido', () => {
    expect(new URL(youtubeEmbedUrl(video, { origin: 'http://repp.example' }) ?? '').searchParams.has('origin')).toBe(false);
    expect(youtubeEmbedUrl({ ...video, videoId: '../evil' })).toBeNull();
    expect(youtubeWatchUrl({ videoId: 'x' })).toBeNull();
  });

  it('el enlace público lleva el segundo de inicio', () => {
    expect(youtubeWatchUrl({ videoId: 'dQw4w9WgXcQ', startSeconds: 5 })).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=5s');
  });
});

describe('crédito y aviso de idioma', () => {
  it('formula el crédito y avisa solo cuando está en inglés', () => {
    expect(youtubeCreditText(video)).toBe('Vídeo de Canal en YouTube');
    expect(youtubeLanguageNotice({ language: 'en' })).toBe('En inglés');
    expect(youtubeLanguageNotice({ language: 'es' })).toBeNull();
  });

  it('pone el español primero sin alterar el orden relativo', () => {
    const list = [{ id: 1, language: 'en' }, { id: 2, language: 'es' }, { id: 3, language: 'en' }, { id: 4, language: 'es' }] as const;
    expect(orderExerciseVideos(list).map((v) => v.id)).toEqual([2, 4, 1, 3]);
  });
});

describe('errores del reproductor', () => {
  it('reconoce los códigos que no se arreglan reintentando', () => {
    for (const code of [100, 101, 150, 153]) expect(isYoutubeUnplayableError(code)).toBe(true);
    expect(isYoutubeUnplayableError(5)).toBe(false);
  });

  it('avanza al siguiente vídeo hasta agotarlos', () => {
    expect(nextYoutubeVideoIndex(0, 2)).toBe(1);
    expect(nextYoutubeVideoIndex(1, 2)).toBeNull();
  });

  it('lee solo mensajes de error del WebView', () => {
    expect(parseYoutubeWebViewMessage('{"type":"error","code":153}')).toEqual({ code: 153 });
    expect(parseYoutubeWebViewMessage('{"type":"other"}')).toBeNull();
    expect(parseYoutubeWebViewMessage('no json')).toBeNull();
  });
});

describe('youtubeEmbedHtml', () => {
  it('escapa el título y deja el iframe como único elemento visible', () => {
    const html = youtubeEmbedHtml(video, 'A "B" <c>', { origin: 'https://repp.example' }) ?? '';
    expect(html).toContain('title="A &quot;B&quot; &lt;c&gt;"');
    expect(html).toContain('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
    expect(html).not.toContain('autoplay');
    expect(youtubeEmbedHtml({ ...video, videoId: 'bad' }, 't')).toBeNull();
  });
});
