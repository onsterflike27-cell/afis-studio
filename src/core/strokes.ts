/**
 * Değişken kalınlıklı fırça darbeleri için saf geometri.
 * Skia'dan bağımsızdır — Node üzerinde test edilebilir.
 */

import type { Stroke, StrokePoint } from '../types';

export interface Point2 {
  x: number;
  y: number;
}

export interface RibbonGeometry {
  /** Poligon: sol kenar ileri, sağ kenar geri */
  polygon: Point2[];
  /** Yuvarlak uç/birleşim daireleri */
  caps: { x: number; y: number; r: number }[];
}

const MIN_HALF = 0.35;

/** Basınç eğrisi: yumuşak başlangıç, geniş orta */
export function pressureToWidth(pressure: number, baseSize: number): number {
  const p = Number.isFinite(pressure) ? Math.max(0, Math.min(1, pressure)) : 0.5;
  const base = Number.isFinite(baseSize) && baseSize > 0 ? baseSize : 1;
  return base * (0.35 + 0.65 * Math.sqrt(p));
}

/**
 * Nokta listesinden şerit (ribbon) geometrisi üretir.
 * Hızlı hareketlerde nokta seyrekleşir; yuvarlak uçlar birleşim boşluklarını kapatır.
 */
export function buildRibbon(points: StrokePoint[], baseSize: number): RibbonGeometry {
  // Geçersiz noktaları ve boyutu el (native çökmelerini önler)
  const clean = points.filter(
    (p) => Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.p),
  );
  const size = Number.isFinite(baseSize) && baseSize > 0 ? baseSize : 1;
  const n = clean.length;
  if (n === 0) return { polygon: [], caps: [] };
  if (n === 1) {
    const r = Math.max(MIN_HALF, pressureToWidth(clean[0].p, size) / 2);
    return {
      polygon: [],
      caps: [{ x: clean[0].x, y: clean[0].y, r: Number.isFinite(r) ? r : MIN_HALF }],
    };
  }

  const left: Point2[] = [];
  const right: Point2[] = [];
  const caps: RibbonGeometry['caps'] = [];

  for (let i = 0; i < n; i++) {
    const prev = clean[Math.max(0, i - 1)];
    const next = clean[Math.min(n - 1, i + 1)];
    let dx = next.x - prev.x;
    let dy = next.y - prev.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) {
      dx = 1;
      dy = 0;
    } else {
      dx /= len;
      dy /= len;
    }
    const half = Math.max(MIN_HALF, pressureToWidth(clean[i].p, size) / 2);
    // normal vektör
    const nx = -dy * half;
    const ny = dx * half;
    left.push({ x: clean[i].x + nx, y: clean[i].y + ny });
    right.push({ x: clean[i].x - nx, y: clean[i].y - ny });
    caps.push({ x: clean[i].x, y: clean[i].y, r: half });
  }

  return { polygon: [...left, ...right.reverse()], caps };
}

/**
 * Basınç örnekleme yardımcıları — hareket hızına göre basınç tahmini.
 * Gerçek stylus basıncı yoksa (ör. parmak) hız tabanlı simülasyon kullanılır.
 */
export class PressureSimulator {
  private last: StrokePoint | null = null;
  private smoothed = 0.55;

  /** Hıza göre basınç üretir; gerçek force değeri varsa onu tercih eder. */
  sample(x: number, y: number, force?: number): StrokePoint {
    let p: number;
    const realForce =
      force !== undefined && force > 0 && force < 1.001 && force !== 0.5 ? force : undefined;
    if (realForce !== undefined) {
      p = realForce;
      this.smoothed = this.smoothed * 0.4 + p * 0.6;
    } else {
      const speed = this.last ? Math.hypot(x - this.last.x, y - this.last.y) : 0;
      // Hızlı hareket = ince çizgi (0.3..1 arası)
      const target = Math.max(0.3, Math.min(1, 1 - speed / 90));
      this.smoothed = this.smoothed * 0.65 + target * 0.35;
      p = this.smoothed;
    }
    this.last = { x, y, p };
    return { x, y, p };
  }

  reset() {
    this.last = null;
    this.smoothed = 0.55;
  }
}

/** Kısa hareket yumuşatma — son 3 noktanın ağırlıklı ortalaması */
export function smoothPoints(points: StrokePoint[]): StrokePoint[] {
  if (points.length < 3) return points;
  const out: StrokePoint[] = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1];
    const b = points[i];
    const c = points[i + 1];
    out.push({
      x: (a.x + b.x * 2 + c.x) / 4,
      y: (a.y + b.y * 2 + c.y) / 4,
      p: (a.p + b.p * 2 + c.p) / 4,
    });
  }
  out.push(points[points.length - 1]);
  return out;
}

/** Vuruşun sınırlayıcı kutusu (hedef testi için) */
export function strokeBounds(stroke: Stroke): { x: number; y: number; w: number; h: number } | null {
  if (stroke.points.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of stroke.points) {
    const r = pressureToWidth(p.p, stroke.size) / 2;
    minX = Math.min(minX, p.x - r);
    minY = Math.min(minY, p.y - r);
    maxX = Math.max(maxX, p.x + r);
    maxY = Math.max(maxY, p.y + r);
  }
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}
