/**
 * Şerit geometrisinden Skia Path üretimi.
 */

import { Skia, type SkPath } from '@shopify/react-native-skia';

import type { Stroke } from '../types';
import { buildRibbon } from './strokes';

/** Tek bir fırça darbesini dolgulu Skia path'ine dönüştürür */
export function strokeToSkPath(stroke: Stroke): SkPath {
  const builder = Skia.PathBuilder.Make();
  const { polygon, caps } = buildRibbon(stroke.points, stroke.size);

  if (polygon.length >= 3) {
    builder.moveTo(polygon[0].x, polygon[0].y);
    for (let i = 1; i < polygon.length; i++) {
      builder.lineTo(polygon[i].x, polygon[i].y);
    }
    builder.close();
  }

  // Yuvarlak uçlar ve birleşimler
  for (const c of caps) {
    builder.addOval(
      { x: c.x - c.r, y: c.y - c.r, width: c.r * 2, height: c.r * 2 },
      false,
    );
  }

  return builder.build();
}
