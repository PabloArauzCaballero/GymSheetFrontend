import { prepareImageForUpload, type ImageShrinker, type PickedImage } from './upload-image';

/** El transformador real (expo-image-manipulator), cargado al usarlo: una app instalada sin el módulo nativo sube el original. */
const shrinkWithManipulator: ImageShrinker = async (uri, resize, quality) => {
  const ImageManipulator = await import('expo-image-manipulator');
  const result = await ImageManipulator.manipulateAsync(uri, resize ? [{ resize }] : [], {
    compress: quality,
    format: ImageManipulator.SaveFormat.JPEG,
  });
  return { uri: result.uri, width: result.width, height: result.height };
};

export function shrinkPickedImage<T extends PickedImage>(file: T): Promise<T> {
  return prepareImageForUpload(file, shrinkWithManipulator);
}
