import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { hasNativeWebView, isAllowedYoutubeNavigation, youtubeBaseUrl } from './youtube-webview.ts';

describe('youtubeBaseUrl', () => {
  it('usa el origen https configurado y cae al de privacidad mejorada si falta o es inválido', () => {
    assert.equal(youtubeBaseUrl('https://repp.example/ruta'), 'https://repp.example/');
    assert.equal(youtubeBaseUrl('http://repp.example'), 'https://www.youtube-nocookie.com/');
    assert.equal(youtubeBaseUrl('no es url'), 'https://www.youtube-nocookie.com/');
    assert.equal(youtubeBaseUrl(null), 'https://www.youtube-nocookie.com/');
  });
});

describe('isAllowedYoutubeNavigation', () => {
  const base = 'https://repp.example/';
  it('permite el documento y el iframe de privacidad mejorada', () => {
    assert.equal(isAllowedYoutubeNavigation('about:blank', base), true);
    assert.equal(isAllowedYoutubeNavigation(base, base), true);
    assert.equal(isAllowedYoutubeNavigation('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0', base), true);
  });
  it('bloquea cualquier otro destino', () => {
    assert.equal(isAllowedYoutubeNavigation('https://www.youtube.com/watch?v=dQw4w9WgXcQ', base), false);
    assert.equal(isAllowedYoutubeNavigation('http://www.youtube-nocookie.com/embed/x', base), false);
    assert.equal(isAllowedYoutubeNavigation('https://evil.example/', base), false);
    assert.equal(isAllowedYoutubeNavigation('javascript:alert(1)', base), false);
  });
});

describe('hasNativeWebView', () => {
  it('detecta el módulo por el gestor de vistas o por el módulo turbo', () => {
    assert.equal(hasNativeWebView({ hasViewManagerConfig: (n) => n === 'RNCWebView' }), true);
    assert.equal(hasNativeWebView({ getTurboModule: (n) => (n === 'RNCWebViewModule' ? {} : null) }), true);
  });
  it('lo da por ausente en un binario sin el módulo o si la consulta falla', () => {
    assert.equal(hasNativeWebView({ hasViewManagerConfig: () => false, getTurboModule: () => null }), false);
    assert.equal(hasNativeWebView({}), false);
    assert.equal(hasNativeWebView({ hasViewManagerConfig: () => { throw new Error('x'); } }), false);
  });
});
