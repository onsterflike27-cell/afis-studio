/**
 * Arka plan kaldırma algoritması testleri — `npm run test:bg` ile çalışır.
 * Sentetik görüntüler üzerinde flood-fill ve chroma-key modlarını doğrular.
 */

import { removeBackground, downscaleRgba, colorDistance } from '../src/core/backgroundRemoval';
import type { RgbaImage } from '../src/core/backgroundRemoval';

let passed = 0;
let failed = 0;

function assert(name: string, cond: boolean, detail?: string) {
  if (cond) {
    passed++;
    console.log(`  ✓ ${name}`);
  } else {
    failed++;
    console.error(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

/** 100x100 beyaz zemin + ortada 40x40 kırmızı kare */
function makeTestImage(): RgbaImage {
  const w = 100;
  const h = 100;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const inSquare = x >= 30 && x < 70 && y >= 30 && y < 70;
      if (inSquare) {
        data[i] = 220; data[i + 1] = 30; data[i + 2] = 30; data[i + 3] = 255;
      } else {
        data[i] = 250; data[i + 1] = 250; data[i + 2] = 250; data[i + 3] = 255;
      }
    }
  }
  return { data, width: w, height: h };
}

console.log('\n— Arka Plan Kaldırma Testleri —\n');

// 1) Kenar flood-fill modu
{
  const img = makeTestImage();
  const out = removeBackground(img, { tolerance: 0.15, feather: 0, mode: 'edge' });
  const alpha = (x: number, y: number) => out.data[(y * out.width + x) * 4 + 3];

  assert('edge: köşe şeffaf', alpha(2, 2) === 0);
  assert('edge: kenar ortası şeffaf', alpha(50, 2) === 0);
  assert('edge: kare merkezi opak', alpha(50, 50) === 255);
  assert('edge: kare kenarı opak', alpha(31, 50) === 255);
  assert('edge: girdi değiştirilmedi', img.data[(2 * 100 + 2) * 4 + 3] === 255);
}

// 2) Feather kenar yumuşatma
{
  const img = makeTestImage();
  const out = removeBackground(img, { tolerance: 0.15, feather: 3, mode: 'edge' });
  const alpha = (x: number, y: number) => out.data[(y * out.width + x) * 4 + 3];
  // Feather sonrası geçiş bölgesinde ara değerler olmalı
  const edgeAlpha = alpha(29, 50); // kare sınırının hemen dışı
  assert('feather: kenarda yumuşak geçiş', edgeAlpha > 0 && edgeAlpha < 255, `alpha=${edgeAlpha}`);
  assert('feather: merkez hâlâ opak', alpha(50, 50) === 255);
}

// 3) Chroma-key modu
{
  const img = makeTestImage();
  const out = removeBackground(img, {
    tolerance: 0.1,
    feather: 0,
    mode: 'chroma',
    seedColor: [250, 250, 250],
  });
  const alpha = (x: number, y: number) => out.data[(y * out.width + x) * 4 + 3];
  assert('chroma: beyaz alan şeffaf', alpha(2, 2) === 0);
  assert('chroma: kırmızı kare opak', alpha(50, 50) === 255);
}

// 4) Renk mesafesi
{
  const d0 = colorDistance(255, 255, 255, 255, 255, 255);
  const d1 = colorDistance(0, 0, 0, 255, 255, 255);
  assert('mesafe: aynı renk = 0', d0 === 0);
  assert('mesafe: siyah-beyaz = 1', Math.abs(d1 - 1) < 1e-6);
}

// 5) Küçültme
{
  const img = makeTestImage();
  const small = downscaleRgba(img, 50);
  assert('küçültme: boyutlar', small.width === 50 && small.height === 50);
  const big = downscaleRgba(img, 500);
  assert('küçültme: büyük girdi değişmez', big === img);
}

console.log(`\nSonuç: ${passed} başarılı, ${failed} başarısız\n`);
if (failed > 0) process.exit(1);
