import {
  isYoutubeUnplayableError,
  nextYoutubeVideoIndex,
  orderExerciseVideos,
  parseYoutubeWebViewMessage,
  youtubeCreditText,
  youtubeEmbedHtml,
  youtubeLanguageNotice,
  youtubePlayerTitle,
  youtubeWatchUrl,
} from '@gymsheet/domain';
import { consoleLogger } from '@gymsheet/observability';
import type { ExerciseVideo } from '@gymsheet/types';
import { Component, useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { Linking, Pressable, Text, TurboModuleRegistry, UIManager, View, type ViewProps } from 'react-native';
import type { WebViewProps } from 'react-native-webview';
import { env } from '@/config/env';
import { hasNativeWebView, isAllowedYoutubeNavigation, youtubeBaseUrl } from '@/features/exercise-detail/youtube-webview';
import { colors, fontSizes, ink, radii, semibold, spacing } from '@/theme';

/**
 * `react-native-webview` es un módulo nativo: una compilación instalada antes de
 * añadirlo no lo trae, y las actualizaciones OTA con este JS también llegan a
 * esos binarios. El `require` no falla (el paquete va en el bundle); lo que
 * falta es el módulo nativo, así que se consulta antes de usarlo. Sin él la
 * ficha muestra el enlace «Verlo en YouTube».
 */
let WebView: ComponentType<WebViewProps> | null = null;
try {
  const nativeAvailable = hasNativeWebView({
    hasViewManagerConfig: (name) => Boolean(UIManager.hasViewManagerConfig?.(name)),
    getTurboModule: (name) => TurboModuleRegistry.get(name),
  });
  if (nativeAvailable) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const webviewModule = require('react-native-webview') as { WebView: ComponentType<WebViewProps> };
    WebView = webviewModule.WebView;
  }
} catch {
  WebView = null;
}

/** Si el WebView falla al pintarse, solo cae el reproductor, no la ficha entera. */
class PlayerBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    consoleLogger.warn('exercise_video.player_crashed', {
      reason: error instanceof Error ? error.message : 'unknown',
    });
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

const ASPECT = 16 / 9;

/**
 * Vídeos tutoriales de YouTube de un ejercicio (F5).
 *
 * El reproductor es el iframe oficial en youtube-nocookie dentro de un WebView
 * con `baseUrl` https (sin él YouTube responde con el error 153), sin
 * reproducción automática y sin nada encima. Debajo va el crédito al canal con
 * enlace y, si el vídeo está en inglés, el aviso. Si YouTube reporta que no se
 * puede incrustar (100/101/150/153) pasa al siguiente vídeo y deja constancia.
 */
export function ExerciseYoutubePlayer({ exerciseId, exerciseName, videos }: { exerciseId: string; exerciseName: string; videos: readonly ExerciseVideo[] }) {
  const ordered = useMemo(() => orderExerciseVideos(videos), [videos]);
  const [index, setIndex] = useState(0);
  const [exhausted, setExhausted] = useState(false);
  const advancedFrom = useRef<string | null>(null);
  const video = ordered[index];
  const baseUrl = useMemo(() => youtubeBaseUrl(env.webOrigin), []);
  const html = useMemo(
    () =>
      video
        ? youtubeEmbedHtml(video, youtubePlayerTitle(exerciseName), {
            origin: baseUrl,
          })
        : null,
    [video, exerciseName, baseUrl],
  );
  if (!video || !html) return null;

  const advance = (reason: string, code?: number) => {
    if (advancedFrom.current === video.videoId) return;
    advancedFrom.current = video.videoId;
    // Sin el id del usuario ni del dispositivo: solo qué vídeo falló y por qué.
    consoleLogger.warn('exercise_video.playback_failed', {
      exerciseId,
      videoId: video.videoId,
      reason,
      code,
    });
    const next = nextYoutubeVideoIndex(index, ordered.length);
    if (next === null) setExhausted(true);
    else setIndex(next);
  };
  const notice = youtubeLanguageNotice(video);
  const watchUrl = youtubeWatchUrl(video);
  const frame: ViewProps['style'] = {
    width: '100%',
    aspectRatio: ASPECT,
    borderRadius: radii.lg,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: ink.black,
  };

  const fallback = (
    <View
      style={[
        frame,
        {
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.surfaceLow,
          padding: spacing.lg,
          gap: spacing.sm,
        },
      ]}
    >
      <Text
        style={{
          color: colors.textSecondary,
          fontSize: fontSizes.sm,
          textAlign: 'center',
        }}
      >
        Este vídeo no se puede ver aquí.
      </Text>
      {watchUrl ? (
        <Pressable accessibilityRole="link" hitSlop={8} onPress={() => void Linking.openURL(watchUrl)} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text
            style={{
              color: colors.text,
              fontSize: fontSizes.sm,
              fontWeight: semibold,
              textDecorationLine: 'underline',
            }}
          >
            Verlo en YouTube
          </Text>
        </Pressable>
      ) : null}
    </View>
  );

  return (
    <View accessibilityLabel="Vídeo tutorial" style={{ gap: spacing.sm }}>
      {exhausted || !WebView ? (
        fallback
      ) : (
        <PlayerBoundary fallback={fallback}>
          <View style={frame}>
            <WebView
              allowsFullscreenVideo
              allowsInlineMediaPlayback
              automaticallyAdjustContentInsets={false}
              // Sin reproducción automática: la inicia quien mira.
              mediaPlaybackRequiresUserAction
              key={video.videoId}
              onError={() => advance('webview_error')}
              onHttpError={(event) => advance('http_error', event.nativeEvent.statusCode)}
              onMessage={(event) => {
                const message = parseYoutubeWebViewMessage(event.nativeEvent.data);
                if (message && isYoutubeUnplayableError(message.code)) advance('player_error', message.code);
              }}
              onShouldStartLoadWithRequest={(request) => isAllowedYoutubeNavigation(request.url, baseUrl)}
              originWhitelist={['https://*', 'about:blank']}
              scrollEnabled={false}
              setSupportMultipleWindows={false}
              source={{ html, baseUrl }}
              style={{ flex: 1, backgroundColor: ink.black }}
            />
          </View>
        </PlayerBoundary>
      )}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: spacing.sm,
        }}
      >
        <Pressable
          accessibilityHint="Abre el canal en YouTube"
          accessibilityRole="link"
          onPress={() => void Linking.openURL(video.channelUrl)}
          style={{ minHeight: 44, justifyContent: 'center' }}
        >
          <Text
            style={{
              color: colors.textSecondary,
              fontSize: fontSizes.xs + 1,
              textDecorationLine: 'underline',
            }}
          >
            {youtubeCreditText(video)}
          </Text>
        </Pressable>
        {notice ? (
          <View
            style={{
              borderRadius: radii.full,
              backgroundColor: colors.surfaceHighest,
              paddingHorizontal: spacing.sm,
              paddingVertical: 2,
            }}
          >
            <Text
              style={{
                color: colors.text,
                fontSize: fontSizes.xs,
                fontWeight: semibold,
              }}
            >
              {notice}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}
