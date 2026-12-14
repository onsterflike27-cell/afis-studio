/**
 * Dışa aktarma yüzeyi — tam çözünürlüklü, görünmez bir Skia Canvas'ta
 * sahneyi çizip anlık görüntü (snapshot) üretir.
 */

import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Canvas, useCanvasRef, useFonts, type SkImage } from '@shopify/react-native-skia';

import { FONT_SOURCES } from '../fonts';
import { PosterContent } from './PosterContent';
import type { PosterDoc } from '../types';

export interface ExportSurfaceProps {
  doc: PosterDoc;
  onSnapshot: (image: SkImage) => void;
  onError: (message: string) => void;
}

export function ExportSurface({ doc, onSnapshot, onError }: ExportSurfaceProps) {
  const ref = useCanvasRef();
  const fonts = useFonts(FONT_SOURCES as unknown as Record<string, number[]>);

  useEffect(() => {
    // Fontlar yüklenene kadar bekle, sonra 2 kare boyunca çizilmesine izin ver
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let tries = 0;

    const attempt = () => {
      if (cancelled) return;
      if (!fonts) {
        if (tries++ < 100) timer = setTimeout(attempt, 50);
        else onError('Fontlar yüklenemedi');
        return;
      }
      timer = setTimeout(() => {
        if (cancelled) return;
        try {
          const image = ref.current?.makeImageSnapshot();
          if (image) onSnapshot(image);
          else onError('Görüntü oluşturulamadı');
        } catch (e) {
          onError(`Dışa aktarma hatası: ${String(e)}`);
        }
      }, 150);
    };
    attempt();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View
      pointerEvents="none"
      style={[styles.offscreen, { width: doc.width, height: doc.height }]}
    >
      <Canvas ref={ref} style={{ width: doc.width, height: doc.height }}>
        <PosterContent doc={doc} />
      </Canvas>
    </View>
  );
}

const styles = StyleSheet.create({
  offscreen: {
    position: 'absolute',
    left: -100000,
    top: 0,
    opacity: 0,
  },
});
