import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { shrinkPickedImage } from '@/lib/shrink-picked-image';
import type { StoryFeedEntry } from '@gymsheet/schemas';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { profilePhotosService, socialService, storiesService } from '@/api/services';
import { PressableScale } from '@/components/motion';
import { StoryViewer } from '@/components/story-viewer';
import { StoryComposer } from '@/components/story-composer';
import { storyThumbnailUrl } from '@/components/story-thumbnail';
import { env } from '@/config/env';
import { useMediaAccessToken } from '@/features/chat/use-media-access-token';
import { ErrorState, Skeleton } from '@/components/feedback';
import { useScreenFrame } from '@/components/layout';
import { Button } from '@/components/ui';
import { notify } from '@/notifications';
import { useStoryPrefs } from '@/state/story-prefs-store';
import { useAuthStore } from '@/state/auth-store';
import { initialsOf } from '@/lib/format';
import { requestId } from '@/lib/request-id';
import { canSubmitStoryAudience, toggleStoryAudienceRecipient } from '@/lib/story-audience-selection';
import { accentPolicy, colors, fontSizes, iconSizes, minTouchTarget, overlay, radii, spacing } from '@/theme';

const AVATAR_SIZE = 60;
/** Diámetro del botón «+» sobre el avatar propio. */
const ADD_BADGE_SIZE = 22;

/**
 * Lo que le falta al «+» para llegar al objetivo táctil del proyecto.
 *
 * Se ve de 22pt —crecerlo lo convertiría en un botón y no en una insignia— pero
 * se toca como 44: `minTouchTarget` no es una recomendación, y este control lo
 * necesita más que ningún otro, porque cuando ya tienes una story activa el
 * pulsable de encima abre el visor y el «+» es el ÚNICO camino para publicar
 * otra.
 *
 * El reparto es asimétrico a propósito: hacia la derecha el margen no serviría
 * de nada —Android descarta los toques que caen fuera del padre, y ahí ya está
 * el borde de la columna—, así que los 22pt que faltan de ancho se toman hacia
 * dentro, sobre el anillo. Vertical: 11 y 11, que sí caben en la columna.
 */
const ADD_BADGE_HIT_SLOP = {
  top: (minTouchTarget - ADD_BADGE_SIZE) / 2,
  bottom: (minTouchTarget - ADD_BADGE_SIZE) / 2,
  left: minTouchTarget - ADD_BADGE_SIZE,
  right: 0,
} as const;

/**
 * El anillo, en tres capas concéntricas.
 *
 * Un `borderWidth` de color plano —lo que había— se lee como un marco; el
 * anillo de Instagram se lee como un aro *separado* de la foto, y esa lectura
 * la produce el hueco, no el grosor. De fuera adentro:
 *
 *   1. `RING_WIDTH` de degradado,
 *   2. `RING_GAP` del color del fondo, que es el hueco,
 *   3. la foto, que sigue midiendo 60pt.
 *
 * De ahí que sean tres vistas superpuestas y no un borde: un borde no puede
 * tener un hueco por dentro.
 */
const RING_WIDTH = 3;
const RING_GAP = 3;
const RING_OUTER = AVATAR_SIZE + (RING_WIDTH + RING_GAP) * 2;
const RING_INNER = AVATAR_SIZE + RING_GAP * 2;

/** Ancho de la columna de cada persona en la tira. */
const COLUMN_WIDTH = RING_OUTER + 4;

/** Estado del anillo: hay algo sin ver, ya se vio todo, o no hay story. */
type RingState = 'unviewed' | 'viewed' | 'none';

/**
 * Degradado del anillo, derivado de la paleta del inquilino.
 *
 * Se replica el *patrón* de Instagram, no su marca: nada de rosa-naranja. Los
 * tres tonos salen del acento activo —claro, pleno y apagado— así que el anillo
 * cambia con el gimnasio igual que el resto de la interfaz. Se calcula en cada
 * render a propósito: `colors.volt` se reescribe al cambiar de marca y guardarlo
 * en una constante de módulo lo congelaría en el acento de referencia.
 */
function ringGradient(): readonly [string, string, string] {
  return [accentPolicy.ink, colors.volt, colors.voltDim];
}

/** Authenticated thumbnail of the story itself; `null` keeps the avatar. */
type StoryThumbnail = { uri: string; token: string } | null;

function StoryRing({
  photoUrl,
  fullName,
  state,
  thumbnail = null,
  onThumbnailError,
}: {
  photoUrl: string | null;
  fullName: string;
  state: RingState;
  thumbnail?: StoryThumbnail;
  onThumbnailError?: () => void;
}) {
  // A broken thumbnail (expired token, purged story) falls back to the avatar
  // instead of leaving an empty circle. Keyed by URI *and* token: after the
  // token refresh the same URI must get another try.
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const thumbnailKey = thumbnail ? `${thumbnail.uri}|${thumbnail.token}` : null;
  const showThumbnail = thumbnail !== null && thumbnailKey !== failedKey;
  return (
    <View style={{ width: RING_OUTER, height: RING_OUTER, alignItems: 'center', justifyContent: 'center' }}>
      {/* Capa 1 — el aro. Con todo visto es un gris apagado y no «nada»: que
          alguien tenga story y ya la hayas visto es información, y sin anillo
          esa persona se confunde con quien no ha publicado. */}
      {state === 'unviewed' ? (
        <LinearGradient
          colors={ringGradient()}
          end={{ x: 0.9, y: 0 }}
          start={{ x: 0.1, y: 1 }}
          style={[StyleSheet.absoluteFill, { borderRadius: radii.full }]}
        />
      ) : state === 'viewed' ? (
        <View
          style={[StyleSheet.absoluteFill, { borderRadius: radii.full, backgroundColor: colors.surfaceHighest }]}
        />
      ) : null}

      {/* Capa 2 — el hueco, del color del fondo de la pantalla. */}
      <View
        style={{
          width: RING_INNER,
          height: RING_INNER,
          borderRadius: radii.full,
          backgroundColor: colors.background,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {/* Capa 3 — la story (como el estado de WhatsApp) o, sin ella, la foto. */}
        {showThumbnail ? (
          <Image
            cachePolicy="memory-disk"
            contentFit="cover"
            onError={() => {
              setFailedKey(thumbnailKey);
              onThumbnailError?.();
            }}
            recyclingKey={thumbnail.uri}
            source={{ uri: thumbnail.uri, headers: { Authorization: `Bearer ${thumbnail.token}` } }}
            style={{
              width: AVATAR_SIZE,
              height: AVATAR_SIZE,
              borderRadius: radii.full,
              backgroundColor: colors.surfaceHigh,
            }}
            transition={150}
          />
        ) : photoUrl ? (
          <Image
            cachePolicy="memory-disk"
            contentFit="cover"
            recyclingKey={photoUrl}
            source={{ uri: photoUrl }}
            style={{
              width: AVATAR_SIZE,
              height: AVATAR_SIZE,
              borderRadius: radii.full,
              backgroundColor: colors.surfaceHigh,
            }}
          />
        ) : (
          <View
            style={{
              width: AVATAR_SIZE,
              height: AVATAR_SIZE,
              borderRadius: radii.full,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: colors.surfaceHigh,
            }}
          >
            <Text style={{ color: colors.text, fontSize: fontSizes.md, fontWeight: '700' }}>
              {initialsOf(fullName, undefined)}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

/**
 * De dónde sale la foto: cámara o galería.
 *
 * Una hoja inferior y no un menú porque son dos acciones del mismo rango, y
 * porque «subir una story» empieza casi siempre por la cámara — la app tiene
 * que poder abrirla sin pasar por el carrete. Mismo patrón que la hoja de
 * preferencias de Comunidad.
 */
function StorySourceSheet({
  visible,
  onClose,
  onCamera,
  onLibrary,
  audienceMode,
  onAudienceModeChange,
  recipientIds,
  onRecipientsChange,
  disabled,
  reviewBeforePublish,
  onReviewChange,
}: {
  reviewBeforePublish: boolean;
  onReviewChange: (next: boolean) => void;
  visible: boolean;
  onClose: () => void;
  onCamera: () => void;
  onLibrary: () => void;
  audienceMode: 'ALL_CONNECTIONS' | 'SELECTED_CONNECTIONS';
  onAudienceModeChange: (mode: 'ALL_CONNECTIONS' | 'SELECTED_CONNECTIONS') => void;
  recipientIds: string[];
  onRecipientsChange: (update: (current: string[]) => string[]) => void;
  disabled: boolean;
}) {
  const insets = useSafeAreaInsets();
  const connections = useQuery({
    queryKey: ['connections', 'accepted-for-stories'],
    queryFn: () => socialService.listConnections('ACCEPTED'),
    enabled: visible,
  });
  const connectionsState = connections.isPending || connections.isFetching
    ? 'loading'
    : connections.isError ? 'error' : 'loaded';
  const selectionIncomplete = !canSubmitStoryAudience(audienceMode, recipientIds, connectionsState);

  return (
    <Modal animationType="slide" onRequestClose={onClose} statusBarTranslucent transparent visible={visible}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: overlay.scrim }}>
        <Pressable accessible={false} onPress={onClose} style={{ flex: 1 }} />

        <View
          accessibilityViewIsModal
          style={{
            borderTopLeftRadius: radii.xl,
            borderTopRightRadius: radii.xl,
            borderWidth: 1,
            borderColor: colors.borderSubtle,
            backgroundColor: colors.surfaceLow,
            paddingTop: spacing.md,
            paddingHorizontal: spacing.lg,
            paddingBottom: insets.bottom + spacing.md,
            gap: spacing.md,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <Text
              accessibilityRole="header"
              style={{ flex: 1, color: colors.text, fontSize: fontSizes.lg, fontWeight: '700', letterSpacing: -0.5 }}
            >
              Ajustes de story
            </Text>
            <Pressable
              accessibilityLabel="Cerrar"
              accessibilityRole="button"
              onPress={onClose}
              style={({ pressed }) => ({
                width: minTouchTarget,
                height: minTouchTarget,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: radii.full,
                backgroundColor: colors.surfaceHigh,
                opacity: pressed ? 0.75 : 1,
              })}
            >
              <Ionicons color={colors.text} name="close" size={iconSizes.md} />
            </Pressable>
          </View>

          <Text style={{ color: colors.textMuted, fontSize: fontSizes.sm, lineHeight: 20 }}>
            Se verá durante 24 horas para tus conexiones aceptadas.
          </Text>

          <View accessibilityRole="radiogroup" style={{ gap: spacing.sm }}>
            {([
              ['ALL_CONNECTIONS', 'Todas mis conexiones aceptadas'],
              ['SELECTED_CONNECTIONS', 'Solo personas elegidas'],
            ] as const).map(([mode, label]) => (
              <Pressable
                accessibilityLabel={label}
                accessibilityRole="radio"
                accessibilityState={{ checked: audienceMode === mode }}
                key={mode}
                onPress={() => onAudienceModeChange(mode)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: minTouchTarget }}
              >
                <Ionicons
                  color={audienceMode === mode ? accentPolicy.ink : colors.textMuted}
                  name={audienceMode === mode ? 'radio-button-on' : 'radio-button-off'}
                  size={iconSizes.md}
                />
                <Text style={{ color: colors.text, fontSize: fontSizes.sm }}>{label}</Text>
              </Pressable>
            ))}
          </View>

          {audienceMode === 'SELECTED_CONNECTIONS' ? (
            <ScrollView accessibilityLabel="Personas que pueden ver la story" style={{ maxHeight: 180 }}>
              {connections.isLoading ? (
                <Text accessibilityLiveRegion="polite" style={{ color: colors.textMuted }}>Cargando conexiones…</Text>
              ) : connections.isError ? (
                <View accessibilityRole="alert" style={{ alignItems: 'flex-start', gap: spacing.xs }}>
                  <Text style={{ color: colors.textMuted }}>No se pudieron cargar las conexiones.</Text>
                  <Button
                    accessibilityLabel="Reintentar cargar conexiones aceptadas"
                    label="Reintentar"
                    loading={connections.isFetching}
                    onPress={() => void connections.refetch()}
                    variant="ghost"
                  />
                </View>
              ) : connections.data?.length ? connections.data.map((connection) => {
                const checked = recipientIds.includes(connection.otherUserId);
                return (
                  <Pressable
                    accessibilityLabel={connection.otherUserName}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked }}
                    key={connection.otherUserId}
                    onPress={() => onRecipientsChange((current) => toggleStoryAudienceRecipient(
                      current,
                      connection.otherUserId,
                      !checked,
                    ))}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: minTouchTarget }}
                  >
                    <Ionicons color={checked ? accentPolicy.ink : colors.textMuted} name={checked ? 'checkbox' : 'square-outline'} size={iconSizes.md} />
                    <Text style={{ color: colors.text, fontSize: fontSizes.sm }}>{connection.otherUserName}</Text>
                  </Pressable>
                );
              }) : <Text style={{ color: colors.textMuted }}>Todavía no tienes conexiones aceptadas.</Text>}
              {recipientIds.length === 0 ? (
                <Text style={{ color: colors.textMuted, paddingVertical: spacing.xs }}>Elige al menos una persona para continuar.</Text>
              ) : null}
            </ScrollView>
          ) : null}

          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: reviewBeforePublish }}
            onPress={() => onReviewChange(!reviewBeforePublish)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: minTouchTarget }}
          >
            <Ionicons
              color={reviewBeforePublish ? accentPolicy.ink : colors.textMuted}
              name={reviewBeforePublish ? 'checkbox' : 'square-outline'}
              size={iconSizes.md}
            />
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontSize: fontSizes.sm, fontWeight: '600' }}>Revisar antes de publicar</Text>
              <Text style={{ color: colors.textMuted, fontSize: fontSizes.xs }}>Añade un texto antes de compartir. Apagado, publica al aceptar la foto.</Text>
            </View>
          </Pressable>

          <Button disabled={disabled || selectionIncomplete} icon="camera-outline" label="Hacer una foto o un vídeo" onPress={onCamera} />
          <Button disabled={disabled || selectionIncomplete} icon="images-outline" label="Elegir de la galería" onPress={onLibrary} variant="ghost" />
        </View>
      </View>
    </Modal>
  );
}

/**
 * Qué se deja subir: foto o vídeo, como en la web.
 *
 * Estuvo restringido a imágenes mientras la app no tenía reproductor: un vídeo
 * publicado desde el navegador quedaba inconsumible en el teléfono. Desde que
 * `story-viewer.tsx` monta `expo-video` —reproduce dentro de la app, silenciado
 * por defecto y con la barra siguiendo la duración real del clip— esa razón
 * desapareció y las dos plataformas admiten lo mismo. `livePhotos` queda fuera
 * a propósito: el backend recibiría la foto y perdería el vídeo emparejado.
 */
const STORY_MEDIA_TYPES: ImagePicker.MediaType[] = ['images', 'videos'];

/**
 * Tope de grabación, en segundos.
 *
 * 15 s es el tramo de una story y el mismo respaldo que usan los dos visores
 * cuando un clip no declara duración, así que grabando desde la app no se puede
 * producir algo más largo de lo que la barra sabe representar sin medirlo.
 *
 * `videoMaxDuration` sólo gobierna la GRABACIÓN (así lo documenta
 * `expo-image-picker`): un vídeo ya existente que se elija del carrete puede
 * durar más, y eso está bien — el visor mide la duración real y el tramo se
 * ajusta. El tope duro de lo que se puede publicar lo pone el backend por
 * tamaño (`CHAT_MEDIA_MAX_BYTES`), y su error llega tal cual al aviso.
 */
const STORY_VIDEO_MAX_SECONDS = 15;
/** Mismo techo que el servidor (25 MB): avisar antes de subir en vez de fallar después. */
const STORY_VIDEO_MAX_BYTES = 25 * 1024 * 1024;

/** Lo que el backend espera en el multipart, salga de la cámara o del carrete. */
function fileFromAsset(
  asset: ImagePicker.ImagePickerAsset,
): { uri: string; name: string; mimeType: string; width?: number; height?: number; fileSize?: number } {
  const isVideo = asset.type === 'video' || (asset.mimeType ?? '').startsWith('video/');
  return {
    uri: asset.uri,
    name: asset.fileName ?? (isVideo ? 'story.mp4' : 'story.jpg'),
    mimeType: asset.mimeType ?? (isVideo ? 'video/mp4' : 'image/jpeg'),
    ...(asset.width ? { width: asset.width } : {}),
    ...(asset.height ? { height: asset.height } : {}),
    ...(asset.fileSize ? { fileSize: asset.fileSize } : {}),
  };
}

/**
 * Tira horizontal de stories arriba de Comunidad — mismo lenguaje que
 * Instagram/WhatsApp: la propia primero (con "+" si no hay una activa),
 * después el resto del tenant, con anillo si tiene algo sin ver.
 */
export function StoriesBar() {
  const queryClient = useQueryClient();
  const principal = useAuthStore((state) => state.principal);
  /** Por quién se abre el visor; `null` es «cerrado». */
  const [openUserId, setOpenUserId] = useState<string | null>(null);
  const [sourceVisible, setSourceVisible] = useState(false);
  const audienceMode = useStoryPrefs((state) => state.audienceMode);
  const reviewBeforePublish = useStoryPrefs((state) => state.reviewBeforePublish);
  const setPrefs = useStoryPrefs((state) => state.set);
  const hydratePrefs = useStoryPrefs((state) => state.hydrate);
  useEffect(() => {
    void hydratePrefs();
  }, [hydratePrefs]);
  const setAudienceMode = useCallback((mode: 'ALL_CONNECTIONS' | 'SELECTED_CONNECTIONS') => setPrefs({ audienceMode: mode }), [setPrefs]);
  const [recipientIds, setRecipientIds] = useState<string[]>([]);
  const uploadAttemptRef = useRef<{
    file: { uri: string; name: string; mimeType: string };
    requestId: string;
    mode: 'ALL_CONNECTIONS' | 'SELECTED_CONNECTIONS';
    recipients: string[];
    caption: string | null;
  } | null>(null);
  /** Lo elegido en cámara o carrete, esperando el «Compartir» de la vista previa. */
  const [draft, setDraft] = useState<{
    file: { uri: string; name: string; mimeType: string };
    isVideo: boolean;
    mode: 'ALL_CONNECTIONS' | 'SELECTED_CONNECTIONS';
    recipients: string[];
  } | null>(null);
  const [uploadFailed, setUploadFailed] = useState(false);

  const feed = useQuery({
    queryKey: ['stories', 'feed'],
    queryFn: () => storiesService.feed(),
    staleTime: 30_000,
    // Sin sondeo con el visor abierto: cada respuesta nueva re-renderizaba el
    // visor entero en mitad de un vídeo. El feed se refresca al cerrar el visor,
    // al publicar o borrar, y con el gesto de refrescar de Comunidad.
  });
  const myPhotos = useQuery({
    queryKey: ['profile', 'photos'],
    queryFn: () => profilePhotosService.list(),
    staleTime: 60_000,
  });
  const myPhotoUrl = myPhotos.data?.[0]?.url ?? null;
  const { token: mediaToken, onMediaError } = useMediaAccessToken();
  // Same gutter `ScrollScreen` pads with (wider on tablets and in landscape).
  const frame = useScreenFrame();
  const thumbnailOf = (stories: StoryFeedEntry['stories']): StoryThumbnail => {
    const uri = mediaToken ? storyThumbnailUrl(stories, env.apiUrl) : null;
    return uri && mediaToken ? { uri, token: mediaToken } : null;
  };
  const myFullName = principal?.nombreCompleto ?? '';
  const currentUserId = principal?.id;

  const upload = useMutation({
    mutationFn: (attempt: NonNullable<typeof uploadAttemptRef.current>) => storiesService.upload(attempt.file, {
      mode: attempt.mode,
      recipientIds: attempt.recipients,
      requestId: attempt.requestId,
    }, attempt.caption),
    onSuccess: async () => {
      uploadAttemptRef.current = null;
      setUploadFailed(false);
      await queryClient.invalidateQueries({ queryKey: ['stories', 'feed'] });
      notify.success('Story publicada — estará visible 24 horas.');
    },
    onError: (error: Error) => {
      setUploadFailed(true);
      notify.error(error.message);
    },
  });
  // `preparing`: la foto se reduce antes de subir y puede tardar; se bloquea el selector entonces.
  const [preparing, setPreparing] = useState(false);
  const busy = upload.isPending || preparing;

  function retryUpload() {
    const attempt = uploadAttemptRef.current;
    if (attempt && !busy) upload.mutate(attempt);
  }

  /** Los tres puntos: ajustes de publicación (audiencia, galería, vista previa). */
  function openSettingsSheet() {
    if (busy) return;
    setSourceVisible(true);
  }

  /**
   * El toque principal: directo a la cámara con los ajustes recordados. Si la
   * audiencia es «personas elegidas» y no hay ninguna marcada, no se puede
   * publicar a nadie: se abren los ajustes en vez de fallar después.
   */
  function startStory() {
    // Una subida a la vez: sin esto, pulsar «+» tres veces lanza tres stories.
    if (busy) return;
    const prefs = useStoryPrefs.getState();
    // Sin los ajustes cargados no se sabe a quién iría: no se publica a ciegas.
    if (!prefs.hydrated) {
      void prefs.hydrate();
      return;
    }
    if (prefs.audienceMode === 'SELECTED_CONNECTIONS' && recipientIds.length === 0) {
      setSourceVisible(true);
      return;
    }
    void handleFromCamera();
  }

  async function submitPicked(result: ImagePicker.ImagePickerResult) {
    const asset = result.canceled ? null : result.assets?.[0];
    if (!asset) return;
    // Límite de vídeo antes de subir (M05): el servidor lo rechazaría tras gastar la subida.
    if (
      (asset.type === 'video' || (asset.mimeType ?? '').startsWith('video/')) &&
      asset.fileSize !== undefined && asset.fileSize > STORY_VIDEO_MAX_BYTES
    ) {
      notify.error('Ese vídeo pesa demasiado. Elige uno más corto (máximo 15 segundos).');
      return;
    }
    // Fotos a 1440 px antes de subir (M05); vídeos y fallos pasan sin tocar.
    setPreparing(true);
    let file: Awaited<ReturnType<typeof shrinkPickedImage>>;
    try {
      file = await shrinkPickedImage(fileFromAsset(asset));
    } finally {
      setPreparing(false);
    }
    // Se lee del store al enviar, no del cierre del render: lo que cuenta es la elección vigente.
    const { audienceMode: mode, reviewBeforePublish: review } = useStoryPrefs.getState();
    if (mode === 'SELECTED_CONNECTIONS' && recipientIds.length === 0) {
      setSourceVisible(true);
      return;
    }
    if (!review) {
      // Sin vista previa: aceptar la foto es publicar (toque mínimo).
      const attempt = { file, requestId: requestId(), mode, recipients: [...recipientIds], caption: null };
      uploadAttemptRef.current = attempt;
      setUploadFailed(false);
      upload.mutate(attempt);
      return;
    }
    setDraft({
      file,
      isVideo: file.mimeType.startsWith('video/'),
      mode,
      recipients: [...recipientIds],
    });
  }

  function publishDraft(caption: string | null) {
    if (!draft) return;
    const attempt = {
      file: draft.file,
      requestId: requestId(),
      mode: draft.mode,
      recipients: draft.recipients,
      caption,
    };
    setDraft(null);
    uploadAttemptRef.current = attempt;
    setUploadFailed(false);
    upload.mutate(attempt);
  }

  async function handleFromCamera() {
    // La hoja se cierra ANTES de lanzar el selector: en iOS un picker nativo
    // presentado sobre un Modal abierto no llega a aparecer.
    setSourceVisible(false);
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      notify.error('Se necesita acceso a la cámara para publicar una story.');
      return;
    }
    void submitPicked(
      await ImagePicker.launchCameraAsync({
        mediaTypes: STORY_MEDIA_TYPES,
        quality: 1,
        videoMaxDuration: STORY_VIDEO_MAX_SECONDS,
      }),
    );
  }

  async function handleFromLibrary() {
    setSourceVisible(false);
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      notify.error('Se necesita acceso a la galería para publicar una story.');
      return;
    }
    void submitPicked(
      await ImagePicker.launchImageLibraryAsync({
        mediaTypes: STORY_MEDIA_TYPES,
        quality: 1,
        videoMaxDuration: STORY_VIDEO_MAX_SECONDS,
      }),
    );
  }

  /**
   * El feed tal y como llega, con una sola corrección: la propia primero.
   *
   * El backend ya devuelve las stories de los matches en el orden de Instagram
   * (sin ver primero, luego por recencia) y **aquí no se reordena nada**: mover
   * la propia al frente es lo único que la tira necesita para pintarse, porque
   * la columna de «Tu historia» va aparte. Se descarta a quien no tenga ninguna
   * story activa: una columna sin contenido no es pulsable.
   */
  const entries = useMemo(() => {
    const all = (feed.data ?? []).filter((entry) => entry.stories.length > 0);
    const mine = all.filter((entry) => entry.userId === currentUserId);
    const others = all.filter((entry) => entry.userId !== currentUserId);
    return [...mine, ...others];
  }, [currentUserId, feed.data]);
  const myEntry = entries.find((entry) => entry.userId === currentUserId);
  const otherEntries = entries.filter((entry) => entry.userId !== currentUserId);

  /**
   * Cerrar es desmontar el visor, no ocultarlo: así no queda ni un temporizador
   * suyo vivo, y la próxima apertura empieza limpia en vez de heredar el índice
   * de la anterior.
   */
  const closeViewer = useCallback(() => {
    setOpenUserId(null);
    void queryClient.invalidateQueries({ queryKey: ['stories', 'feed'] });
  }, [queryClient]);

  return (
    <>
      {feed.isPending ? (
        <Skeleton height={RING_OUTER + 20} />
      ) : feed.isError ? (
        // Sin esto una caída de red se leía como «nadie ha publicado nada».
        <ErrorState error={feed.error} onRetry={() => void feed.refetch()} />
      ) : (
        // The strip bleeds to the screen edge (like Instagram/WhatsApp) instead
        // of being clipped at the gutter mid-avatar; the padding keeps the first
        // ring aligned with the rest of the content.
        <ScrollView
          contentContainerStyle={{
            gap: spacing.md,
            paddingVertical: spacing.xs,
            paddingLeft: frame.gutter + frame.insets.left,
            paddingRight: frame.gutter + frame.insets.right,
          }}
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginLeft: -(frame.gutter + frame.insets.left), marginRight: -(frame.gutter + frame.insets.right) }}
        >
          {/* Los dos pulsables son hermanos, no uno dentro de otro: en Android
              el padre se queda con el toque destinado al hijo, y el «+» dejaba
              de responder justo en la acción que la tira existe para ofrecer. */}
          <View style={{ alignItems: 'center', gap: 4, width: COLUMN_WIDTH }}>
            <PressableScale
              accessibilityLabel={myEntry ? 'Ver tu story' : 'Publicar una story'}
              haptic="none"
              onPress={() => (myEntry ? setOpenUserId(myEntry.userId) : startStory())}
              scaleTo={0.94}
            >
              <StoryRing
                fullName={myFullName}
                onThumbnailError={onMediaError}
                photoUrl={myPhotoUrl}
                state={!myEntry ? 'none' : myEntry.hasUnviewed ? 'unviewed' : 'viewed'}
                thumbnail={myEntry ? thumbnailOf(myEntry.stories) : null}
              />
            </PressableScale>
            <Text
              accessibilityLiveRegion="polite"
              numberOfLines={1}
              style={{ color: colors.textMuted, fontSize: fontSizes.xs, maxWidth: COLUMN_WIDTH }}
            >
              {busy ? 'Publicando…' : 'Tu historia'}
            </Text>
            {/* Ajustes de story: esquina superior del anillo, simétrica al «+». */}
            <PressableScale
              accessibilityLabel="Ajustes de story"
              disabled={busy}
              hitSlop={10}
              onPress={openSettingsSheet}
              scaleTo={0.88}
              style={{
                position: 'absolute',
                top: 0,
                right: 0,
                width: ADD_BADGE_SIZE,
                height: ADD_BADGE_SIZE,
                borderRadius: radii.full,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: colors.surfaceHighest,
                borderWidth: 2,
                borderColor: colors.background,
              }}
            >
              <Ionicons color={colors.text} name="ellipsis-horizontal" size={12} />
            </PressableScale>
            {uploadFailed ? (
              <Pressable accessibilityRole="button" onPress={retryUpload}>
                <Text style={{ color: colors.volt, fontSize: fontSizes.xs, fontWeight: '700', textDecorationLine: 'underline' }}>
                  Reintentar subida
                </Text>
              </Pressable>
            ) : null}
            <PressableScale
              accessibilityLabel={busy ? 'Publicando story…' : 'Agregar story'}
              accessibilityState={{ disabled: busy, busy: busy }}
              disabled={busy}
              hitSlop={ADD_BADGE_HIT_SLOP}
              onPress={startStory}
              scaleTo={0.88}
              style={{
                position: 'absolute',
                // Esquina inferior derecha del anillo, desbordándolo 2pt.
                top: RING_OUTER + 2 - ADD_BADGE_SIZE,
                right: 0,
                width: ADD_BADGE_SIZE,
                height: ADD_BADGE_SIZE,
                borderRadius: radii.full,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: colors.volt,
                borderWidth: 2,
                borderColor: colors.background,
              }}
            >
              {busy ? (
                <ActivityIndicator color={colors.background} size="small" style={{ transform: [{ scale: 0.7 }] }} />
              ) : (
                <Ionicons color={colors.background} name="add" size={14} />
              )}
            </PressableScale>
          </View>

          {otherEntries.map((entry) => (
            <PressableScale
              // El estado del anillo es visual; para un lector de pantalla hay
              // que decirlo con palabras o no existe.
              accessibilityLabel={`Ver story de ${entry.fullName}${entry.hasUnviewed ? ', sin ver' : ''}`}
              haptic="none"
              key={entry.userId}
              onPress={() => setOpenUserId(entry.userId)}
              scaleTo={0.94}
              style={{ alignItems: 'center', gap: 4, width: COLUMN_WIDTH }}
            >
              <StoryRing
                fullName={entry.fullName}
                onThumbnailError={onMediaError}
                photoUrl={entry.photoUrl}
                state={entry.hasUnviewed ? 'unviewed' : 'viewed'}
                thumbnail={thumbnailOf(entry.stories)}
              />
              <Text numberOfLines={1} style={{ color: colors.textMuted, fontSize: fontSizes.xs, maxWidth: COLUMN_WIDTH }}>
                {entry.fullName.split(' ')[0]}
              </Text>
            </PressableScale>
          ))}
        </ScrollView>
      )}

      <StorySourceSheet
        audienceMode={audienceMode}
        disabled={busy}
        onCamera={() => void handleFromCamera()}
        onClose={() => setSourceVisible(false)}
        onAudienceModeChange={setAudienceMode}
        onReviewChange={(next) => setPrefs({ reviewBeforePublish: next })}
        reviewBeforePublish={reviewBeforePublish}
        onRecipientsChange={setRecipientIds}
        onLibrary={() => void handleFromLibrary()}
        recipientIds={recipientIds}
        visible={sourceVisible}
      />

      {draft ? (
        <StoryComposer
          audienceLabel={draft.mode === 'ALL_CONNECTIONS'
            ? 'Todas tus conexiones'
            : draft.recipients.length === 1 ? '1 persona' : `${draft.recipients.length} personas`}
          draft={{ uri: draft.file.uri, isVideo: draft.isVideo }}
          onCancel={() => setDraft(null)}
          onPublish={publishDraft}
        />
      ) : null}

      {/* El visor recibe el feed entero y por quién empezar, no una entrada
          suelta: sin el resto no podría pasar a la siguiente persona al acabar
          las stories de ésta. Montado sólo mientras está abierto. */}
      {openUserId ? (
        <StoryViewer feed={entries} onClose={closeViewer} startUserId={openUserId} />
      ) : null}
    </>
  );
}
