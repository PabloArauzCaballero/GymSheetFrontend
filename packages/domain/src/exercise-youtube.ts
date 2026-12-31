/**
 * Vídeos tutoriales de YouTube (F5): reglas puras compartidas por web y móvil.
 *
 * Una sola fuente para el crédito, el aviso de idioma, la URL de incrustación y
 * qué hacer cuando el reproductor falla, de modo que las dos apps enseñen lo
 * mismo. Cumple las condiciones de YouTube: reproductor sin modificar, crédito
 * visible al canal, sin reproducción automática ni elementos encima.
 */

/** Lo mínimo que esta lógica necesita de un vídeo; estructural, como `ExerciseMediaLike`. */
export interface ExerciseYoutubeVideoLike {
  readonly videoId: string;
  readonly language: 'es' | 'en';
  readonly channelName: string;
  readonly channelUrl: string;
  readonly startSeconds?: number | null;
  readonly endSeconds?: number | null;
}

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/u;

export function isYoutubeVideoId(value: string): boolean {
  return VIDEO_ID.test(value);
}

/** Enlace público del vídeo en YouTube (el de «Ver en YouTube»). `null` si el id no es válido. */
export function youtubeWatchUrl(video: Pick<ExerciseYoutubeVideoLike, 'videoId' | 'startSeconds'>): string | null {
  if (!isYoutubeVideoId(video.videoId)) return null;
  const start = video.startSeconds && video.startSeconds > 0 ? `&t=${Math.floor(video.startSeconds)}s` : '';
  return `https://www.youtube.com/watch?v=${video.videoId}${start}`;
}

export interface YoutubeEmbedOptions {
  /** Origen https de la app que incrusta; evita el error 153 al darle a YouTube un `Referer` válido. */
  readonly origin?: string | null;
}

function validOrigin(origin: string | null | undefined): string | null {
  if (!origin) return null;
  try {
    const url = new URL(origin);
    return url.protocol === 'https:' ? url.origin : null;
  } catch {
    return null;
  }
}

/**
 * URL del iframe en el dominio de privacidad mejorada. Sin `autoplay`: lo
 * reproduce quien mira. `null` si el id no es un id de YouTube.
 */
export function youtubeEmbedUrl(video: ExerciseYoutubeVideoLike, options: YoutubeEmbedOptions = {}): string | null {
  if (!isYoutubeVideoId(video.videoId)) return null;
  const params = new URLSearchParams({ rel: '0', playsinline: '1', modestbranding: '1', enablejsapi: '1' });
  if (video.startSeconds && video.startSeconds > 0) params.set('start', String(Math.floor(video.startSeconds)));
  if (video.endSeconds && video.endSeconds > 0) params.set('end', String(Math.floor(video.endSeconds)));
  const origin = validOrigin(options.origin);
  if (origin) params.set('origin', origin);
  return `https://www.youtube-nocookie.com/embed/${video.videoId}?${params.toString()}`;
}

/** Crédito obligatorio bajo el reproductor. */
export function youtubeCreditText(video: Pick<ExerciseYoutubeVideoLike, 'channelName'>): string {
  return `Vídeo de ${video.channelName} en YouTube`;
}

/** Aviso cuando el único vídeo disponible no está en español. */
export function youtubeLanguageNotice(video: Pick<ExerciseYoutubeVideoLike, 'language'>): string | null {
  return video.language === 'en' ? 'En inglés' : null;
}

/** Texto accesible del reproductor. */
export function youtubePlayerTitle(exerciseName: string): string {
  return `Vídeo tutorial de ${exerciseName}`;
}

/** Español primero; se conserva el orden del servidor (prioridad) dentro de cada idioma. */
export function orderExerciseVideos<T extends Pick<ExerciseYoutubeVideoLike, 'language'>>(videos: readonly T[]): T[] {
  return [...videos].sort((a, b) => Number(b.language === 'es') - Number(a.language === 'es'));
}

/**
 * Códigos de error del reproductor de YouTube. 100 (no existe/privado), 101 y
 * 150 (no permite incrustarlo) y 153 (falta el Referer/origen) no se arreglan
 * reintentando: se pasa al siguiente vídeo y se informa. El resto (2, 5, red…)
 * también cae al siguiente porque quien mira solo quiere ver la técnica.
 */
export const YOUTUBE_UNPLAYABLE_ERRORS = [100, 101, 150, 153] as const;

export function isYoutubeUnplayableError(code: number): boolean {
  return (YOUTUBE_UNPLAYABLE_ERRORS as readonly number[]).includes(code);
}

/** Índice del siguiente vídeo a probar tras un fallo, o `null` si no quedan. */
export function nextYoutubeVideoIndex(current: number, total: number): number | null {
  return current + 1 < total ? current + 1 : null;
}

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/**
 * Documento HTML para el WebView del móvil: un iframe que ocupa todo el
 * espacio y avisa a la app con `postMessage` cuando el reproductor da error
 * (YouTube envía `{event:'onError', info:<código>}` a la ventana padre gracias a
 * `enablejsapi=1`). Se carga con `baseUrl` https propio, que es lo que evita el
 * error 153. Sin overlays: el iframe es el único elemento.
 */
export function youtubeEmbedHtml(video: ExerciseYoutubeVideoLike, title: string, options: YoutubeEmbedOptions = {}): string | null {
  const src = youtubeEmbedUrl(video, options);
  if (!src) return null;
  const esc = (value: string) => value.replace(/[&<>"']/gu, (char) => ESCAPES[char] ?? char);
  return [
    '<!doctype html><html><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">',
    '<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}iframe{border:0;width:100%;height:100%}</style>',
    '</head><body>',
    `<iframe id="p" src="${esc(src)}" title="${esc(title)}" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`,
    '<script>window.addEventListener("message",function(e){try{var d=typeof e.data==="string"?JSON.parse(e.data):e.data;',
    'if(d&&d.event==="onError"&&window.ReactNativeWebView){window.ReactNativeWebView.postMessage(JSON.stringify({type:"error",code:Number(d.info)}))}}catch(_){}});',
    'var f=document.getElementById("p");f.addEventListener("load",function(){f.contentWindow.postMessage(JSON.stringify({event:"listening",id:1}),"*")});</script>',
    '</body></html>',
  ].join('');
}

/** Lee el mensaje del WebView; `null` si no es un error del reproductor. */
export function parseYoutubeWebViewMessage(raw: string): { code: number } | null {
  try {
    const data = JSON.parse(raw) as { type?: unknown; code?: unknown };
    return data.type === 'error' && typeof data.code === 'number' && Number.isFinite(data.code) ? { code: data.code } : null;
  } catch {
    return null;
  }
}
