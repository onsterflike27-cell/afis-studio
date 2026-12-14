/**
 * Afiş Stüdyosu — ortak tip tanımları.
 * Sahne modeli: arka plan + katman listesi (alttan üste).
 */

export type Tool = 'select' | 'draw' | 'erase' | 'text' | 'image' | 'effects' | 'background';

/** Kalem/parmak dokunuşu — p: basınç 0..1 */
export interface StrokePoint {
  x: number;
  y: number;
  p: number;
}

export interface Stroke {
  id: string;
  points: StrokePoint[];
  color: string;
  size: number;
  opacity: number;
  erase: boolean;
}

/** Görüntü efektleri (görsel katmanları ve arka plan görseli için) */
export interface Effects {
  brightness: number; // -1..1
  contrast: number; // -1..1
  saturation: number; // -1..1
  hueRotate: number; // 0..360 derece
  blur: number; // 0..50 px
  grayscale: number; // 0..1
  sepia: number; // 0..1
}

export const defaultEffects: Effects = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  hueRotate: 0,
  blur: 0,
  grayscale: 0,
  sepia: 0,
};

export type TextAlign = 'left' | 'center' | 'right';

/** Tipografi ayarları */
export interface TextStyleSpec {
  fontFamily: string; // FONT_KEYS anahtarı
  fontSize: number;
  color: string;
  letterSpacing: number; // px
  lineHeight: number; // çarpan (0.8..3)
  align: TextAlign;
  uppercase: boolean;
  strokeWidth: number; // 0 = kontursuz
  strokeColor: string;
  shadow: boolean;
  shadowColor: string;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
}

export const defaultTextStyle: TextStyleSpec = {
  fontFamily: 'Montserrat-600',
  fontSize: 96,
  color: '#FFFFFF',
  letterSpacing: 0,
  lineHeight: 1.2,
  align: 'center',
  uppercase: false,
  strokeWidth: 0,
  strokeColor: '#000000',
  shadow: false,
  shadowColor: '#000000',
  shadowBlur: 12,
  shadowOffsetX: 0,
  shadowOffsetY: 6,
};

/** Katman dönüşümü — x/y merkez konumu (doküman koordinatı) */
export interface Transform {
  x: number;
  y: number;
  scale: number;
  rotation: number; // radyan
}

export interface LayerBase {
  id: string;
  name: string;
  visible: boolean;
  opacity: number;
  transform: Transform;
}

export interface DrawLayer extends LayerBase {
  type: 'draw';
  strokes: Stroke[];
}

export interface ImageLayer extends LayerBase {
  type: 'image';
  /** Orijinal kaynak (galeriden gelen uri) */
  sourceUri: string | null;
  /** İşlenmiş görsel (ör. arka planı kaldırılmış) base64 PNG. null ise sourceUri kullanılır. */
  processedBase64: string | null;
  /** Ekranda kapladığı kutu (ölçek 1 iken, doküman koordinatı) */
  width: number;
  height: number;
  effects: Effects;
}

export interface TextLayer extends LayerBase {
  type: 'text';
  text: string;
  style: TextStyleSpec;
}

export type Layer = DrawLayer | ImageLayer | TextLayer;

export interface Background {
  color: string;
  /** İsteğe bağlı lineer gradyan (color üzerine bindirilir) */
  gradient: { colors: string[]; angle: number } | null;
  /** İsteğe bağlı arka plan görseli */
  processedBase64: string | null;
  sourceUri: string | null;
  effects: Effects;
}

export interface PosterDoc {
  width: number;
  height: number;
  background: Background;
  layers: Layer[];
  selectedLayerId: string | null;
}

export interface BrushSettings {
  color: string;
  size: number;
  opacity: number;
}

export interface CanvasView {
  width: number;
  height: number;
  /** Doküman → görünüm ölçeği */
  fit: number;
  offsetX: number;
  offsetY: number;
}

export function isImageLayer(l: Layer): l is ImageLayer {
  return l.type === 'image';
}

export function isTextLayer(l: Layer): l is TextLayer {
  return l.type === 'text';
}

export function isDrawLayer(l: Layer): l is DrawLayer {
  return l.type === 'draw';
}
