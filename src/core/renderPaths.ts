/**
 * Şerit geometrisinden Skia Path üretimi.
 * Geçersiz (NaN/Infinity) girdilere karşı dayanıklıdır: hiçbir zaman
 * native tarafa geçersiz koordinat göndermez.
 */

import { Skia, type SkPath } from '@shopify/react-native-skia';

import type { Stroke } from '../types';
import { buildRibbon } from './strokes';

const isFiniteNum = (n: number) => Number.isFinite(n);

/** Tek bir fırça darbesini dolgulu Skia path'ine dönüştürür */
export function strokeToSkPath(stroke: Stroke): SkPath {
  const builder = Skia.PathBuilder.Make();

  // Geçersiz noktaları el — native taraf NaN kabul etmez
  const points = stroke.points.filter(
    (p) => isFiniteNum(p.x) && isFiniteNum(p.y) && isFiniteNum(p.p),
  );
  const size = isFiniteNum(stroke.size) && stroke.size > 0 ? stroke.size : 1;

  if (points.length === 0) return builder.build();

  const { polygon, caps } = buildRibbon(points, size);

  if (polygon.length >= 3) {
    const first = polygon[0];
    if (isFiniteNum(first.x) && isFiniteNum(first.y)) {
      builder.moveTo(first.x, first.y);
      for (let i = 1; i < polygon.length; i++) {
        const pt = polygon[i];
        if (!isFiniteNum(pt.x) || !isFiniteNum(pt.y)) continue;
        builder.lineTo(pt.x, pt.y);
      }
      builder.close();
    }
  }

  // Yuvarlak uçlar ve birleşimler — addCircle ile (dikdörtgen doğrulama riski yok)
  for (const c of caps) {
    const r = isFiniteNum(c.r) ? Math.min(Math.max(c.r, 0.01), 10000) : 0.01;
    if (!isFiniteNum(c.x) || !isFiniteNum(c.y)) continue;
    builder.addCircle(c.x, c.y, r);
  }

  return builder.build();
}
