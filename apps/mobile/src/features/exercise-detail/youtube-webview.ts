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

/**
 * ¿Trae esta compilación el módulo nativo de `react-native-webview`? El `require`
 * del JS siempre funciona (el paquete va en el bundle, también en una
 * actualización OTA); lo que falta en un binario viejo es el módulo nativo, y el
 * fallo llega al pintar `<WebView>`. Se pregunta por los dos registros (arquitectura
 * antigua y nueva) con funciones inyectadas para poder probarlo sin React Native.
 */
export function hasNativeWebView(probes: {
  hasViewManagerConfig?: (name: string) => boolean;
  getTurboModule?: (name: string) => unknown;
}): boolean {
  try {
    if (probes.hasViewManagerConfig?.('RNCWebView')) return true;
    if (probes.getTurboModule?.('RNCWebViewModule') != null) return true;
  } catch {
    // Si ni siquiera se puede preguntar, se trata como ausente.
  }
  return false;
}
