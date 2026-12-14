/**
 * Arka plan kaldırma işlemleri — görüntü katmanları üzerinde
 * flood-fill / renk anahtarlama uygular.
 */

import type { SkImage } from '@shopify/react-native-skia';

import { removeBackground, sampleColorAt, type RemovalOptions, type RgbaImage } from './backgroundRemoval';
import { rgbaToSkImage, skImageToBase64Png, skImageToRgba } from './pixels';

export interface RemovalResult {
  ok: boolean;
  base64?: string;
  message: string;
}

/**
 * Görsele arka plan kaldırma uygular, işlenmiş base64 PNG döndürür.
 */
export function applyBackgroundRemoval(image: SkImage, opts: RemovalOptions): RemovalResult {
  const rgba = skImageToRgba(image);
  if (!rgba) return { ok: false, message: 'Piksel verisi okunamadı.' };

  const cleaned: RgbaImage = removeBackground(rgba, opts);
  const out = rgbaToSkImage(cleaned);
  if (!out) return { ok: false, message: 'İşlenmiş görsel oluşturulamadı.' };

  try {
    const base64 = skImageToBase64Png(out);
    return { ok: true, base64, message: 'Arka plan kaldırıldı.' };
  } catch (e) {
    return { ok: false, message: `Kodlama hatası: ${String(e)}` };
  }
}

/**
 * Görsele "chroma key" için köşe renklerinin ortalamasını örnekler.
 * Tek renkli arka planlar için otomatik tohum renk üretir.
 */
export function sampleCornerColor(image: SkImage): [number, number, number] | null {
  const rgba = skImageToRgba(image);
  if (!rgba) return null;
  const { width: w, height: h } = rgba;
  const samples: [number, number, number][] = [
    sampleColorAt(rgba, 2, 2),
    sampleColorAt(rgba, w - 3, 2),
    sampleColorAt(rgba, 2, h - 3),
    sampleColorAt(rgba, w - 3, h - 3),
  ];
  const avg: [number, number, number] = [
    Math.round(samples.reduce((s, c) => s + c[0], 0) / samples.length),
    Math.round(samples.reduce((s, c) => s + c[1], 0) / samples.length),
    Math.round(samples.reduce((s, c) => s + c[2], 0) / samples.length),
  ];
  return avg;
}

/** RGB'yi CSS rengine çevirir (önizleme için) */
export function rgbToHex(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
}
