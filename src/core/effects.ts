/**
 * Görüntü efektleri — 4x5 renk matrisi kompozisyonu + bulanıklık.
 * Saf TypeScript; Skia'ya matris olarak aktarılır.
 */

import type { Effects } from '../types';
import { defaultEffects } from '../types';

/** 4x5 renk matrisi (satır-major: 20 eleman) */
export type Matrix4x5 = number[];

const identity = (): Matrix4x5 => [
  1, 0, 0, 0, 0,
  0, 1, 0, 0, 0,
  0, 0, 1, 0, 0,
  0, 0, 0, 1, 0,
];

/** 4x5 matrisleri birleştirir (a sonra b uygulanacak şekilde: b ∘ a) */
export function multiply4x5(a: Matrix4x5, b: Matrix4x5): Matrix4x5 {
  // 5x5'e genişlet, çarp, tekrar 4x5'e indir
  const A: number[][] = [];
  const B: number[][] = [];
  for (let r = 0; r < 4; r++) {
    A.push([a[r * 5], a[r * 5 + 1], a[r * 5 + 2], a[r * 5 + 3], a[r * 5 + 4]]);
    B.push([b[r * 5], b[r * 5 + 1], b[r * 5 + 2], b[r * 5 + 3], b[r * 5 + 4]]);
  }
  const out: Matrix4x5 = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 5; c++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) {
        sum += B[r][k] * A[k][c];
      }
      // çeviri sütunu (c=4): A'nın 5. sütunu doğrudan eklenir
      if (c === 4) sum += B[r][4];
      out.push(sum);
    }
  }
  return out;
}

function brightnessMatrix(b: number): Matrix4x5 {
  const m = identity();
  m[4] = b;
  m[9] = b;
  m[14] = b;
  return m;
}

function contrastMatrix(c: number): Matrix4x5 {
  const s = 1 + c;
  const t = (1 - s) / 2;
  const m = identity();
  m[0] = s; m[4] = t;
  m[6] = s; m[9] = t;
  m[12] = s; m[14] = t;
  return m;
}

function saturationMatrix(sat: number): Matrix4x5 {
  const s = 1 + sat;
  // Rec.709 luminance ağırlıkları
  const lr = 0.2126, lg = 0.7152, lb = 0.0722;
  return [
    lr + (1 - lr) * s, lg - lg * s, lb - lb * s, 0, 0,
    lr - lr * s, lg + (1 - lg) * s, lb - lb * s, 0, 0,
    lr - lr * s, lg - lg * s, lb + (1 - lb) * s, 0, 0,
    0, 0, 0, 1, 0,
  ];
}

function hueRotateMatrix(deg: number): Matrix4x5 {
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const lr = 0.2126, lg = 0.7152, lb = 0.0722;
  return [
    lr + cos * (1 - lr) + sin * -lr,
    lg + cos * -lg + sin * -lg,
    lb + cos * -lb + sin * (1 - lb),
    0, 0,
    lr + cos * -lr + sin * 0.143,
    lg + cos * (1 - lg) + sin * 0.14,
    lb + cos * -lb + sin * -0.283,
    0, 0,
    lr + cos * -lr + sin * -(1 - lr),
    lg + cos * -lg + sin * lg,
    lb + cos * (1 - lb) + sin * lb,
    0, 0,
    0, 0, 0, 1, 0,
  ];
}

const lumaMatrix = (): Matrix4x5 => [
  0.2126, 0.7152, 0.0722, 0, 0,
  0.2126, 0.7152, 0.0722, 0, 0,
  0.2126, 0.7152, 0.0722, 0, 0,
  0, 0, 0, 1, 0,
];

const sepiaMatrix = (): Matrix4x5 => [
  0.393, 0.769, 0.189, 0, 0,
  0.349, 0.686, 0.168, 0, 0,
  0.272, 0.534, 0.131, 0, 0,
  0, 0, 0, 1, 0,
];

function lerpMatrix(a: Matrix4x5, b: Matrix4x5, t: number): Matrix4x5 {
  return a.map((v, i) => v * (1 - t) + b[i] * t);
}

/** Efektleri tek bir 4x5 renk matrisine dönüştürür */
export function effectsToColorMatrix(e: Effects): Matrix4x5 {
  let m = identity();
  if (e.brightness !== 0) m = multiply4x5(m, brightnessMatrix(e.brightness));
  if (e.contrast !== 0) m = multiply4x5(m, contrastMatrix(e.contrast));
  if (e.saturation !== 0) m = multiply4x5(m, saturationMatrix(e.saturation));
  if (e.hueRotate !== 0) m = multiply4x5(m, hueRotateMatrix(e.hueRotate));
  if (e.grayscale > 0) m = multiply4x5(m, lerpMatrix(identity(), lumaMatrix(), e.grayscale));
  if (e.sepia > 0) m = multiply4x5(m, lerpMatrix(identity(), sepiaMatrix(), e.sepia));
  return m;
}

export function isIdentityEffects(e: Effects): boolean {
  return (
    e.brightness === 0 &&
    e.contrast === 0 &&
    e.saturation === 0 &&
    e.hueRotate === 0 &&
    e.blur === 0 &&
    e.grayscale === 0 &&
    e.sepia === 0
  );
}

export function cloneEffects(e: Effects): Effects {
  return { ...e };
}

export { identity as identityMatrix, defaultEffects };
