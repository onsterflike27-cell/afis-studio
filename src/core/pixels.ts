/**
 * Skia ↔ RGBA piksel adaptörleri ve base64 görsel yardımcıları.
 */

import {
  AlphaType,
  ColorType,
  ImageFormat,
  Skia,
  type SkImage,
} from '@shopify/react-native-skia';

import type { RgbaImage } from './backgroundRemoval';

const rgbaInfo = (width: number, height: number) => ({
  width,
  height,
  colorType: ColorType.RGBA_8888,
  alphaType: AlphaType.Unpremul,
});

/** SkImage → RGBA8888 (unpremultiplied) piksel dizisi */
export function skImageToRgba(image: SkImage): RgbaImage | null {
  const width = image.width();
  const height = image.height();
  if (width <= 0 || height <= 0) return null;
  const pixels = image.readPixels(0, 0, rgbaInfo(width, height));
  if (!pixels) return null;
  const data =
    pixels instanceof Uint8Array ? new Uint8ClampedArray(pixels.buffer.slice(0)) : null;
  if (!data) return null;
  return { data, width, height };
}

/** RGBA piksel dizisi → SkImage */
export function rgbaToSkImage(img: RgbaImage): SkImage | null {
  const bytes = new Uint8Array(img.data.buffer ? img.data : Array.from(img.data));
  const data = Skia.Data.fromBytes(bytes);
  return Skia.Image.MakeImage(rgbaInfo(img.width, img.height), data, img.width * 4);
}

/** SkImage → base64 PNG */
export function skImageToBase64Png(image: SkImage, quality = 100): string {
  return image.encodeToBase64(ImageFormat.PNG, quality);
}

/** base64 (PNG/JPEG, data URI olabilir) → SkImage */
export function base64ToSkImage(base64: string): SkImage | null {
  const clean = base64.includes(',') ? base64.split(',')[1] : base64;
  try {
    const data = Skia.Data.fromBase64(clean);
    return Skia.Image.MakeImageFromEncoded(data);
  } catch {
    return null;
  }
}

/** SkImage'i indirme/galeri için base64'e kodlar (null-safe) */
export function encodePng(image: SkImage | null): string | null {
  if (!image) return null;
  try {
    return skImageToBase64Png(image);
  } catch {
    return null;
  }
}
