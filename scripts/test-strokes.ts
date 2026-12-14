/**
 * Çizim geometrisi güvenlik testleri — `npm run test:strokes` ile çalışır.
 * Geçersiz (NaN/Infinity) girdilerin native çökmeye yol açmamasını doğrular.
 */

import {
  buildRibbon,
  pressureToWidth,
  smoothPoints,
  strokeBounds,
  PressureSimulator,
} from '../src/core/strokes';
import type { StrokePoint } from '../src/types';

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

const finite = (n: number) => Number.isFinite(n);
const allFinite = (pts: { x: number; y: number }[]) => pts.every((p) => finite(p.x) && finite(p.y));

const P = (x: number, y: number, p = 0.6): StrokePoint => ({ x, y, p });

// 1) Boş girdi
{
  const r = buildRibbon([], 10);
  assert('boş: poligon ve kapak boş', r.polygon.length === 0 && r.caps.length === 0);
}

// 2) Tek nokta — tek kapak, sonlu yarıçap
{
  const r = buildRibbon([P(100, 200)], 28);
  assert('tek nokta: 1 kapak, poligon boş', r.caps.length === 1 && r.polygon.length === 0);
  assert('tek nokta: yarıçap sonlu ve pozitif', finite(r.caps[0].r) && r.caps[0].r > 0);
}

// 3) NaN noktalar elenir
{
  const r = buildRibbon([P(NaN, 10), P(50, 50), P(Infinity, 60), P(60, 60, NaN)], 12);
  assert('NaN eleme: yalnız 1 geçerli nokta → 1 kapak', r.caps.length === 1 && r.polygon.length === 0);
  assert('NaN eleme: kapaklar sonlu', allFinite(r.caps));
}

// 4) Tümü geçersiz → boş
{
  const r = buildRibbon([P(NaN, NaN, NaN), P(Infinity, -Infinity, 0.5)], 10);
  assert('tümü geçersiz: boş geometri', r.polygon.length === 0 && r.caps.length === 0);
}

// 5) Geçersiz boyut — sonlu çıktı
{
  const r = buildRibbon([P(10, 10), P(20, 20)], NaN);
  assert('NaN boyut: yine sonlu poligon', r.polygon.length >= 3 && allFinite(r.polygon) && allFinite(r.caps));
  const r2 = buildRibbon([P(10, 10), P(20, 20)], -5);
  assert('negatif boyut: sonlu çıktı', allFinite(r2.polygon) && allFinite(r2.caps));
}

// 6) Çakışık noktalar (sıfır uzunluk) — yön vektörü koruması
{
  const r = buildRibbon([P(50, 50), P(50, 50), P(50, 50)], 8);
  assert('çakışık noktalar: sonlu geometri', r.polygon.length >= 3 && allFinite(r.polygon) && allFinite(r.caps));
}

// 7) Normal çokgen — poligon 2n, kapaklar n
{
  const r = buildRibbon([P(0, 0), P(100, 0), P(100, 100)], 10);
  assert('üçgen: poligon 6, kapak 3', r.polygon.length === 6 && r.caps.length === 3);
}

// 8) pressureToWidth sertleştirme
{
  assert('basınç NaN → sonlu', finite(pressureToWidth(NaN, 10)));
  assert('basınç sınır < 0 kırpılır', pressureToWidth(-1, 10) === pressureToWidth(0, 10));
  assert('boyut 0 → sonlu', finite(pressureToWidth(0.5, 0)));
}

// 9) smoothPoints kimlik davranışları
{
  assert('smooth: 0-2 nokta aynen döner', smoothPoints([]).length === 0 && smoothPoints([P(1, 1)]).length === 1 && smoothPoints([P(1, 1), P(2, 2)]).length === 2);
  const s = smoothPoints([P(0, 0), P(10, 10), P(20, 20)]);
  assert('smooth: 3 nokta → 3 nokta', s.length === 3 && allFinite(s));
}

// 10) strokeBounds sonluluğu
{
  const b = strokeBounds({ id: 's', points: [P(10, 10, NaN), P(30, 30)], color: '#fff', size: 8, opacity: 1, erase: false });
  assert('bounds: sonlu kutu', b !== null && allFinite([b]) && finite(b.w) && finite(b.h));
  const b0 = strokeBounds({ id: 's2', points: [], color: '#fff', size: 8, opacity: 1, erase: false });
  assert('bounds: boş darbe → null', b0 === null);
}

// 11) PressureSimulator — force yolları
{
  const sim = new PressureSimulator();
  const a = sim.sample(10, 10, undefined);
  const b = sim.sample(20, 20, NaN);
  const c = sim.sample(30, 30, 0.8);
  assert('sim: örnekler sonlu', [a, b, c].every((p) => finite(p.p) && finite(p.x)));
  sim.reset();
  const d = sim.sample(0, 0);
  assert('sim: reset sonrası sonlu', finite(d.p));
}

console.log(`\nSonuç: ${passed} başarılı, ${failed} başarısız\n`);
if (failed > 0) process.exit(1);
