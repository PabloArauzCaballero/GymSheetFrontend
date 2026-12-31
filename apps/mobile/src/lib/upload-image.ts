/**
 * Reducción de fotos antes de subirlas (M05): una foto de cámara pesa varios MB
 * y el servidor la reescala igual. Recortar a 1440 px por el lado largo y
 * recomprimir ahorra subida y el trabajo posterior, sin diferencia visible en
 * pantalla móvil.
 *
 * Sin dependencias de React Native: la herramienta de transformación llega por
 * parámetro para poder probar la decisión con `node --test`.
 */
export const UPLOAD_IMAGE_MAX_SIDE = 1440;
export const UPLOAD_IMAGE_QUALITY = 0.8;
/** Bajo este peso (bytes) una foto que ya cabe en 1440 px no se recomprime. */
export const UPLOAD_IMAGE_SKIP_BELOW_BYTES = 350_000;

export type PickedImage = { uri: string; name: string; mimeType: string; width?: number; height?: number; fileSize?: number };
export type ImageShrinker = (
  uri: string,
  resize: { width: number } | { height: number } | null,
  quality: number,
) => Promise<{ uri: string; width: number; height: number }>;

/** `null` si la foto ya está bien; si no, el lado a fijar (el otro se calcula manteniendo la proporción). */
export function planImageResize(
  width: number | undefined,
  height: number | undefined,
  maxSide = UPLOAD_IMAGE_MAX_SIDE,
): { width: number } | { height: number } | null {
  if (!width || !height) return null;
  if (Math.max(width, height) <= maxSide) return null;
  return width >= height ? { width: maxSide } : { height: maxSide };
}

function jpegName(name: string): string {
  const dot = name.lastIndexOf('.');
  const stem = dot > 0 ? name.slice(0, dot) : name || 'photo';
  return `${stem}.jpg`;
}

/**
 * Devuelve el archivo a subir. Solo JPEG/HEIC (un PNG puede llevar transparencia que JPEG aplanaría); los vídeos y los GIF/WebP animados
 * pasan tal cual. Cualquier fallo del transformador (módulo nativo ausente en
 * una app instalada, memoria) devuelve el original: subir grande es mejor que no subir.
 */
export async function prepareImageForUpload<T extends PickedImage>(file: T, shrink: ImageShrinker): Promise<T> {
  if (!/^image\/(jpe?g|heic|heif)$/iu.test(file.mimeType)) return file;
  const resize = planImageResize(file.width, file.height);
  if (!resize && file.fileSize !== undefined && file.fileSize < UPLOAD_IMAGE_SKIP_BELOW_BYTES) return file;
  try {
    const out = await shrink(file.uri, resize, UPLOAD_IMAGE_QUALITY);
    return { ...file, uri: out.uri, name: jpegName(file.name), mimeType: 'image/jpeg', width: out.width, height: out.height };
  } catch {
    return file;
  }
}
