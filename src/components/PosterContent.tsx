/**
 * Poster sahnesi — arka plan + katmanların Skia ile çizimi.
 * Hem etkileşimli editör hem de dışa aktarma yüzeyi tarafından kullanılır.
 */

import React, { useMemo } from 'react';
import {
  Blur,
  Circle,
  Group,
  Image,
  LinearGradient,
  Paint,
  PaintStyle,
  Path,
  Rect,
  Skia,
  Text as SkiaText,
  useImage,
  type SkImage,
  type SkPaint,
} from '@shopify/react-native-skia';

import { getFont, usePosterFonts } from '../fonts';
import { logStep } from '../core/crashLog';
import { effectsToColorMatrix, isIdentityEffects } from '../core/effects';
import { base64ToSkImage } from '../core/pixels';
import { strokeToSkPath } from '../core/renderPaths';
import { pressureToWidth } from '../core/strokes';
import { useEditor } from '../state/store';
import type {
  DrawLayer,
  ImageLayer,
  Layer,
  PosterDoc,
  Stroke,
  TextLayer,
  TextStyleSpec,
} from '../types';

// ——— Görsel önbellekleri (darbeler ve işlenmiş görseller değişmezdir) ———

const strokePathCache = new Map<string, ReturnType<typeof strokeToSkPath>>();
/**
 * Darbe yolunu döndürür. `cache` yalnızca tamamlanmış (değişmez) darbeler
 * için true yapılmalı — canlı darbe her karede yeniden hesaplanır.
 */
function getStrokePath(stroke: Stroke, cache = true): ReturnType<typeof strokeToSkPath> {
  if (!cache) return strokeToSkPath(stroke);
  let p = strokePathCache.get(stroke.id);
  if (!p) {
    p = strokeToSkPath(stroke);
    strokePathCache.set(stroke.id, p);
  }
  return p;
}

const base64ImageCache = new Map<string, SkImage | null>();
function getBase64Image(b64: string): SkImage | null {
  if (!base64ImageCache.has(b64)) {
    base64ImageCache.set(b64, base64ToSkImage(b64));
  }
  return base64ImageCache.get(b64) ?? null;
}

// ——— Güvenli (yolsuz) darbe çizimi: Path nesnesi üretmez ———

interface StrokeCircle {
  x: number;
  y: number;
  r: number;
}

const strokeCircleCache = new Map<string, StrokeCircle[]>();

function strokeToCircles(stroke: Stroke, cache = true): StrokeCircle[] {
  if (cache) {
    const cached = strokeCircleCache.get(stroke.id);
    if (cached) return cached;
  }
  const clean = stroke.points.filter(
    (p) => Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.p),
  );
  const out: StrokeCircle[] = [];
  if (clean.length > 0) {
    // Performans için yoğun noktaları seyrelt (daireler örtüştüğü için görsel kayıp yok)
    const step = Math.max(1, Math.floor(clean.length / 240));
    for (let i = 0; i < clean.length; i += step) {
      const p = clean[i];
      const r = pressureToWidth(p.p, stroke.size) / 2;
      out.push({ x: p.x, y: p.y, r: Math.max(0.35, Math.min(Number.isFinite(r) ? r : 0.35, 10000)) });
    }
    const last = clean[clean.length - 1];
    const lastR = pressureToWidth(last.p, stroke.size) / 2;
    out.push({ x: last.x, y: last.y, r: Math.max(0.35, Math.min(Number.isFinite(lastR) ? lastR : 0.35, 10000)) });
  }
  if (cache) strokeCircleCache.set(stroke.id, out);
  return out;
}

/** Tek darbe — mod'a göre daireler veya yol ile çizer */
function StrokeView({ stroke, live }: { stroke: Stroke; live: boolean }) {
  const mode = useEditor((s) => s.debugMode);

  if (mode === 'yol') {
    logStep(`render:yol-${live ? 'canli' : 'tamam'}`);
    return (
      <Path
        path={live ? strokeToSkPath(stroke) : getStrokePath(stroke)}
        color={stroke.color}
        opacity={stroke.opacity}
        blendMode={stroke.erase ? 'clear' : 'srcOver'}
        style="fill"
      />
    );
  }

  const circles = live ? strokeToCircles(stroke, false) : strokeToCircles(stroke);
  return (
    <>
      {circles.map((c, i) => (
        <Circle
          key={i}
          cx={c.x}
          cy={c.y}
          r={c.r}
          color={stroke.color}
          opacity={stroke.opacity}
          blendMode={stroke.erase ? 'clear' : 'srcOver'}
        />
      ))}
    </>
  );
}

/** Efektleri Skia paint'ine uygular */
function buildEffectPaint(effects: ImageLayer['effects']): SkPaint | null {
  if (isIdentityEffects(effects)) return null;
  const paint = Skia.Paint();
  const matrix = effectsToColorMatrix(effects);
  paint.setColorFilter(Skia.ColorFilter.MakeMatrix(matrix));
  return paint;
}

// ——— Alt bileşenler ———

function DrawLayerView({ layer }: { layer: DrawLayer }) {
  return (
    <Group layer opacity={layer.opacity}>
      {layer.strokes.map((stroke) => (
        <StrokeView key={stroke.id} stroke={stroke} live={false} />
      ))}
    </Group>
  );
}

function UriImage({
  uri,
  paint,
  width,
  height,
  fit,
}: {
  uri: string;
  paint: SkPaint | null;
  width: number;
  height: number;
  fit?: 'fill' | 'cover' | 'contain';
}) {
  const image = useImage(uri);
  if (!image) return null;
  return (
    <Image
      image={image}
      x={0}
      y={0}
      width={width}
      height={height}
      fit={fit ?? 'fill'}
      paint={paint ?? undefined}
    />
  );
}

function ImageLayerView({ layer }: { layer: ImageLayer }) {
  const processed = layer.processedBase64 ? getBase64Image(layer.processedBase64) : null;
  const paint = useMemo(() => buildEffectPaint(layer.effects), [layer.effects]);
  const t = layer.transform;

  return (
    <Group
      opacity={layer.opacity}
      transform={[
        { translateX: t.x },
        { translateY: t.y },
        { rotate: t.rotation },
        { scale: t.scale },
        { translateX: -layer.width / 2 },
        { translateY: -layer.height / 2 },
      ]}
    >
      {processed ? (
        <Image
          image={processed}
          x={0}
          y={0}
          width={layer.width}
          height={layer.height}
          fit="fill"
          paint={paint ?? undefined}
        />
      ) : layer.sourceUri ? (
        <UriImage uri={layer.sourceUri} paint={paint} width={layer.width} height={layer.height} />
      ) : null}
    </Group>
  );
}

interface PositionedGlyph {
  ch: string;
  x: number;
  y: number;
}

interface TextLayout {
  glyphs: PositionedGlyph[];
  blockWidth: number;
  blockHeight: number;
}

function layoutTextLayer(
  text: string,
  style: TextStyleSpec,
  font: { measureText: (s: string) => { width: number } },
  maxWidth: number,
): TextLayout {
  const content = style.uppercase ? text.toLocaleUpperCase('tr-TR') : text;
  const rawLines = content.split('\n');
  const lineH = style.fontSize * style.lineHeight;

  // Otomatik satır sarma
  const lines: string[] = [];
  for (const raw of rawLines) {
    if (raw.length === 0) {
      lines.push('');
      continue;
    }
    let current = '';
    for (const ch of raw) {
      const candidate = current + ch;
      const w = measureLine(candidate, style, font);
      if (w > maxWidth && current.length > 0) {
        lines.push(current);
        current = ch;
      } else {
        current = candidate;
      }
    }
    lines.push(current);
  }

  const glyphs: PositionedGlyph[] = [];
  let blockWidth = 0;
  const lineWidths = lines.map((line) => {
    const w = measureLine(line, style, font);
    blockWidth = Math.max(blockWidth, w);
    return w;
  });

  const blockHeight = lines.length * lineH;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineW = lineWidths[i];
    let x =
      style.align === 'left'
        ? -blockWidth / 2
        : style.align === 'right'
          ? blockWidth / 2 - lineW
          : -lineW / 2;
    const y = -blockHeight / 2 + i * lineH + style.fontSize * 0.82;
    for (const ch of line) {
      glyphs.push({ ch, x, y });
      x += font.measureText(ch).width + style.letterSpacing;
    }
  }

  return { glyphs, blockWidth, blockHeight };
}

function measureLine(
  line: string,
  style: TextStyleSpec,
  font: { measureText: (s: string) => { width: number } },
): number {
  if (line.length === 0) return 0;
  let w = 0;
  for (const ch of line) {
    w += font.measureText(ch).width + style.letterSpacing;
  }
  return Math.max(0, w - style.letterSpacing);
}

function TextLayerView({ layer, fontsReady }: { layer: TextLayer; fontsReady: boolean }) {
  const style = layer.style;
  const t = layer.transform;
  const font = useMemo(
    () => getFont(usePosterFontsCache.get(), style.fontFamily, style.fontSize),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [style.fontFamily, style.fontSize, fontsReady],
  );

  const layout = useMemo(() => {
    if (!font) return null;
    return layoutTextLayer(layer.text, style, font, 900);
  }, [font, layer.text, style]);

  if (!font || !layout) return null;

  const paint = Skia.Paint();
  paint.setColor(Skia.Color(style.color));

  const strokePaint =
    style.strokeWidth > 0
      ? (() => {
          const p = Skia.Paint();
          p.setColor(Skia.Color(style.strokeColor));
          p.setStyle(PaintStyle.Stroke);
          p.setStrokeWidth(style.strokeWidth);
          p.setAntiAlias(true);
          return p;
        })()
      : null;

  return (
    <Group
      opacity={layer.opacity}
      transform={[
        { translateX: t.x },
        { translateY: t.y },
        { rotate: t.rotation },
        { scale: t.scale },
      ]}
    >
      {style.shadow &&
        layout.glyphs.map((g, i) => (
          <SkiaText
            key={`s${i}`}
            x={g.x + style.shadowOffsetX}
            y={g.y + style.shadowOffsetY}
            text={g.ch}
            font={font}
          >
            <Paint color={style.shadowColor}>
              <Blur blur={style.shadowBlur / 2} />
            </Paint>
          </SkiaText>
        ))}
      {strokePaint &&
        layout.glyphs.map((g, i) => (
          <SkiaText key={`o${i}`} x={g.x} y={g.y} text={g.ch} font={font} paint={strokePaint} />
        ))}
      {layout.glyphs.map((g, i) => (
        <SkiaText key={i} x={g.x} y={g.y} text={g.ch} font={font} paint={paint} />
      ))}
    </Group>
  );
}

/** Font sağlayıcısını modül düzeyinde paylaş (usePosterFonts her çağrılır) */
const usePosterFontsCache = {
  provider: null as ReturnType<typeof usePosterFonts> | null,
  get() {
    return this.provider;
  },
};

function BackgroundView({ doc }: { doc: PosterDoc }) {
  const bg = doc.background;
  const processed = bg.processedBase64 ? getBase64Image(bg.processedBase64) : null;
  const paint = useMemo(() => buildEffectPaint(bg.effects), [bg.effects]);

  // Gradyan köşe noktaları (açıya göre)
  const gradientCoords = useMemo(() => {
    if (!bg.gradient) return null;
    const rad = (bg.gradient.angle * Math.PI) / 180;
    const cx = doc.width / 2;
    const cy = doc.height / 2;
    const len = Math.hypot(doc.width, doc.height) / 2;
    return {
      start: { x: cx - Math.cos(rad) * len, y: cy - Math.sin(rad) * len },
      end: { x: cx + Math.cos(rad) * len, y: cy + Math.sin(rad) * len },
    };
  }, [bg.gradient, doc.width, doc.height]);

  return (
    <Group>
      <Rect x={0} y={0} width={doc.width} height={doc.height} color={bg.color} />
      {bg.gradient && gradientCoords && (
        <Rect x={0} y={0} width={doc.width} height={doc.height}>
          <LinearGradient
            start={gradientCoords.start}
            end={gradientCoords.end}
            colors={bg.gradient.colors}
          />
        </Rect>
      )}
      {processed ? (
        <Image
          image={processed}
          x={0}
          y={0}
          width={doc.width}
          height={doc.height}
          fit="cover"
          paint={paint ?? undefined}
        />
      ) : bg.sourceUri ? (
        <UriImage
          uri={bg.sourceUri}
          paint={paint}
          width={doc.width}
          height={doc.height}
          fit="cover"
        />
      ) : null}
    </Group>
  );
}

function LayerView({ layer, fontsReady }: { layer: Layer; fontsReady: boolean }) {
  if (!layer.visible) return null;
  switch (layer.type) {
    case 'draw':
      return <DrawLayerView layer={layer} />;
    case 'image':
      return <ImageLayerView layer={layer} />;
    case 'text':
      return <TextLayerView layer={layer} fontsReady={fontsReady} />;
    default:
      return null;
  }
}

export interface PosterContentProps {
  doc: PosterDoc;
  /** Canlı (tamamlanmamış) çizim darbesi */
  liveStroke?: Stroke | null;
}

/** Tüm sahneyi çizer — editör ve dışa aktarma ortak kullanır */
export function PosterContent({ doc, liveStroke }: PosterContentProps) {
  const provider = usePosterFonts();
  usePosterFontsCache.provider = provider;
  const fontsReady = provider !== null;

  return (
    <Group>
      <BackgroundView doc={doc} />
      {doc.layers.map((layer) => (
        <LayerView key={layer.id} layer={layer} fontsReady={fontsReady} />
      ))}
      {liveStroke && (
        <Group layer>
          <StrokeView stroke={liveStroke} live />
        </Group>
      )}
    </Group>
  );
}

export { getStrokePath, getBase64Image };
