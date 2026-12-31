/**
 * Reglas del WebView del reproductor de YouTube que no dependen de React Native
 * y por eso se prueban con `node --test`.
 */

/** Origen que YouTube ve como página incrustadora cuando la app no configura uno propio. */
export const YOUTUBE_FALLBACK_ORIGIN = 'https://www.youtube-nocookie.com';

/** `baseUrl` https del documento: lo que YouTube recibe como Referer (error 153 si falta). */
export function youtubeBaseUrl(configuredOrigin: string | null | undefined): string {
  if (configuredOrigin) {
    try {
      const url = new URL(configuredOrigin);
      if (url.protocol === 'https:') return `${url.origin}/`;
    } catch {
      // Un valor mal escrito en el entorno no debe dejar la ficha sin vídeo.
    }
  }
  return `${YOUTUBE_FALLBACK_ORIGIN}/`;
}

/**
 * ¿Puede el WebView cargar esta URL? Solo el propio documento (`about:blank`,
 * el `baseUrl`) y el iframe de privacidad mejorada. Cualquier otro destino
 * (anuncios, enlaces del reproductor, redirecciones) no se abre dentro de la app.
 */
export function isAllowedYoutubeNavigation(url: string, baseUrl: string): boolean {
  if (url === 'about:blank' || url === baseUrl) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname === 'www.youtube-nocookie.com' && parsed.pathname.startsWith('/embed/');
  } catch {
    return false;
  }
}
