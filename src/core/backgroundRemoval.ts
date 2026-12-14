/**
 * Arka plan kaldırma — saf TypeScript, cihaz üzerinde çalışır.
 *
 * İki mod:
 *  - 'edge':   Kenarlardan flood-fill ile bağlantılı arka planı kaldırır
 *              (düz/tek renk arka planlar için ideal).
 *  - 'chroma': Seçilen renge yakın tüm pikselleri kaldırır (yeşil ekran vb.).
 *
 * Kenar yumuşatma (feather) alfa maskesine kutu bulanıklığı uygular.
 * Bu modül Skia'dan bağımsızdır — Node üzerinde test edilebilir.
 */

export interface RgbaImage {
  data: Uint8ClampedArray | Uint8Array;
  width: number;
  height: number;
}

export interface RemovalOptions {
  /** 0..1 — renk benzerlik eşiği */
  tolerance: number;
  /** 0..30 px — kenar yumuşatma yarıçapı */
  feather: number;
  mode: 'edge' | 'chroma';
  /** 'chroma' modunda kaldırılacak renk */
  seedColor?: [number, number, number];
}

const SQRT3 = Math.sqrt(3);

/** İki RGB rengi arasındaki normalize mesafe (0..1) */
export function colorDistance(
  r1: number, g1: number, b1: number,
  r2: number, g2: number, b2: number,
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db) / (255 * SQRT3);
}

/** Görüntüden belirli pikselin RGB değerini al */
export function sampleColorAt(img: RgbaImage, x: number, y: number): [number, number, number] {
  const xi = Math.max(0, Math.min(img.width - 1, Math.round(x)));
  const yi = Math.max(0, Math.min(img.height - 1, Math.round(y)));
  const i = (yi * img.width + xi) * 4;
  return [img.data[i], img.data[i + 1], img.data[i + 2]];
}

/** Kenar piksellerinin ortalama rengi (köşeler + kenar ortaları) */
function averageBorderColor(img: RgbaImage): [number, number, number] {
  const { width: w, height: h, data } = img;
  const samples: [number, number][] = [
    [0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1],
    [w >> 1, 0], [w >> 1, h - 1], [0, h >> 1], [w - 1, h >> 1],
    [w >> 2, 0], [(3 * w) >> 2, 0], [w >> 2, h - 1], [(3 * w) >> 2, h - 1],
  ];
  let r = 0, g = 0, b = 0;
  for (const [x, y] of samples) {
    const i = (y * w + x) * 4;
    r += data[i];
    g += data[i + 1];
    b += data[i + 2];
  }
  const n = samples.length;
  return [r / n, g / n, b / n];
}

/** Ayrılabilir kutu bulanıklığı — alfa maskesi için */
function boxBlurAlpha(alpha: Float32Array, w: number, h: number, radius: number): Float32Array {
  if (radius <= 0) return alpha;
  const r = Math.round(radius);
  const tmp = new Float32Array(alpha.length);
  const out = new Float32Array(alpha.length);
  const win = 2 * r + 1;

  // yatay geçiş
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    for (let x = -r; x <= r; x++) sum += alpha[row + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) {
      tmp[row + x] = sum / win;
      sum -= alpha[row + Math.min(w - 1, Math.max(0, x - r))];
      sum += alpha[row + Math.min(w - 1, Math.max(0, x + r + 1))];
    }
  }

  // dikey geçiş
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let y = -r; y <= r; y++) sum += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = sum / win;
      sum -= tmp[Math.min(h - 1, Math.max(0, y - r)) * w + x];
      sum += tmp[Math.min(h - 1, Math.max(0, y + r + 1)) * w + x];
    }
  }
  return out;
}

/**
 * Arka planı kaldırır — yeni bir RgbaImage döner (girdi değiştirilmez).
 */
export function removeBackground(img: RgbaImage, opts: RemovalOptions): RgbaImage {
  const { width: w, height: h, data } = img;
  const n = w * h;
  const tol = Math.max(0, Math.min(1, opts.tolerance));

  // 1) Alfa maskesi: 1 = koru, 0 = kaldır
  const mask = new Float32Array(n);
  mask.fill(1);

  const [sr, sg, sb] =
    opts.mode === 'chroma' && opts.seedColor
      ? opts.seedColor
      : averageBorderColor(img);

  if (opts.mode === 'chroma') {
    // Yumuşak geçişli renk anahtarlama
    const hard = tol;
    const soft = tol * 1.35 + 0.02;
    for (let i = 0; i < n; i++) {
      const j = i * 4;
      const d = colorDistance(data[j], data[j + 1], data[j + 2], sr, sg, sb);
      if (d <= hard) mask[i] = 0;
      else if (d < soft) mask[i] = (d - hard) / (soft - hard);
    }
  } else {
    // Kenarlardan flood-fill (BFS)
    const visited = new Uint8Array(n);
    const queue = new Int32Array(n);
    let head = 0;
    let tail = 0;

    const isBg = (i: number): boolean => {
      const j = i * 4;
      return colorDistance(data[j], data[j + 1], data[j + 2], sr, sg, sb) <= tol;
    };

    // sınır pikselleriyle başla
    for (let x = 0; x < w; x++) {
      for (const y of [0, h - 1]) {
        const i = y * w + x;
        if (!visited[i] && isBg(i)) {
          visited[i] = 1;
          queue[tail++] = i;
        }
      }
    }
    for (let y = 1; y < h - 1; y++) {
      for (const x of [0, w - 1]) {
        const i = y * w + x;
        if (!visited[i] && isBg(i)) {
          visited[i] = 1;
          queue[tail++] = i;
        }
      }
    }

    while (head < tail) {
      const i = queue[head++];
      mask[i] = 0;
      const x = i % w;
      const y = (i / w) | 0;
      // 4-komşuluk
      if (x > 0) {
        const k = i - 1;
        if (!visited[k] && isBg(k)) { visited[k] = 1; queue[tail++] = k; }
      }
      if (x < w - 1) {
        const k = i + 1;
        if (!visited[k] && isBg(k)) { visited[k] = 1; queue[tail++] = k; }
      }
      if (y > 0) {
        const k = i - w;
        if (!visited[k] && isBg(k)) { visited[k] = 1; queue[tail++] = k; }
      }
      if (y < h - 1) {
        const k = i + w;
        if (!visited[k] && isBg(k)) { visited[k] = 1; queue[tail++] = k; }
      }
    }
  }

  // 2) Feather — maskeyi yumuşat
  const blurred = opts.feather > 0 ? boxBlurAlpha(mask, w, h, opts.feather) : mask;

  // 3) Sonucu üret: alfa = mevcut alfa × maske
  const out = new Uint8ClampedArray(data.length);
  for (let i = 0; i < n; i++) {
    const j = i * 4;
    out[j] = data[j];
    out[j + 1] = data[j + 1];
    out[j + 2] = data[j + 2];
    out[j + 3] = data[j + 3] * blurred[i];
  }

  return { data: out, width: w, height: h };
}

/** Kaba önizleme için görüntüyü küçültür (UI sürgü canlı önizleme) */
export function downscaleRgba(img: RgbaImage, maxDim: number): RgbaImage {
  const { width: w, height: h, data } = img;
  const scale = Math.min(1, maxDim / Math.max(w, h));
  if (scale >= 1) return img;
  const nw = Math.max(1, Math.round(w * scale));
  const nh = Math.max(1, Math.round(h * scale));
  const out = new Uint8ClampedArray(nw * nh * 4);
  for (let y = 0; y < nh; y++) {
    for (let x = 0; x < nw; x++) {
      const sx = Math.min(w - 1, Math.round(x / scale));
      const sy = Math.min(h - 1, Math.round(y / scale));
      const si = (sy * w + sx) * 4;
      const di = (y * nw + x) * 4;
      out[di] = data[si];
      out[di + 1] = data[si + 1];
      out[di + 2] = data[si + 2];
      out[di + 3] = data[si + 3];
    }
  }
  return { data: out, width: nw, height: nh };
}
