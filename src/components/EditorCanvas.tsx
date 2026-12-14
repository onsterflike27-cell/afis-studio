/**
 * Editör tuvali — Skia sahnesi + jest işleme (çizim, seçme, dönüştürme).
 * Stylus kalemler basıncı `force` alanıyla gelir; basıncı olmayan
 * girişlerde hız tabanlı simülasyon kullanılır.
 *
 * Jest mimarisi: tek bir Pan jesti araç durumuna göre çizim ya da
 * taşıma başlatır (ayrı pan jestleri yarışa girip birbirini eziyordu).
 * Bütün jest geri çağrıları try/catch ile sarılıdır: bir JS hatası
 * uygulamayı kapatmaz, uyarı olarak loglanır.
 */

import React, { useCallback, useMemo, useRef } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { Canvas, Group } from '@shopify/react-native-skia';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import { PressureSimulator, strokeBounds, smoothPoints } from '../core/strokes';
import { toDocPoint, useEditor } from '../state/store';
import { nextId } from '../state/store';
import type { Layer, Stroke, TextLayer } from '../types';
import { PosterContent } from './PosterContent';

// ——— Hedef testi ———

function rotatePoint(
  px: number, py: number,
  cx: number, cy: number,
  rotation: number, scale: number,
): { x: number; y: number } {
  const dx = (px - cx) / (scale || 1);
  const dy = (py - cy) / (scale || 1);
  const cos = Math.cos(-rotation);
  const sin = Math.sin(-rotation);
  return { x: dx * cos - dy * sin, y: dx * sin + dy * cos };
}

function approxTextSize(layer: TextLayer): { w: number; h: number } {
  const lines = layer.text.split('\n');
  const maxLen = Math.max(1, ...lines.map((l) => l.length));
  return {
    w: maxLen * layer.style.fontSize * 0.56 + layer.style.letterSpacing * maxLen,
    h: lines.length * layer.style.fontSize * layer.style.lineHeight,
  };
}

function hitTest(layers: Layer[], x: number, y: number): string | null {
  for (let i = layers.length - 1; i >= 0; i--) {
    const layer = layers[i];
    if (!layer.visible) continue;
    const t = layer.transform;
    const local = rotatePoint(x, y, t.x, t.y, t.rotation, t.scale);

    if (layer.type === 'image') {
      if (
        Math.abs(local.x) <= layer.width / 2 + 12 &&
        Math.abs(local.y) <= layer.height / 2 + 12
      ) {
        return layer.id;
      }
    } else if (layer.type === 'text') {
      const { w, h } = approxTextSize(layer);
      if (Math.abs(local.x) <= w / 2 + 12 && Math.abs(local.y) <= h / 2 + 12) {
        return layer.id;
      }
    } else if (layer.type === 'draw') {
      for (const stroke of layer.strokes) {
        const b = strokeBounds(stroke);
        if (b && x >= b.x - 8 && x <= b.x + b.w + 8 && y >= b.y - 8 && y <= b.y + b.h + 8) {
          return layer.id;
        }
      }
    }
  }
  return null;
}

// ——— Bileşen ———

export function EditorCanvas() {
  const doc = useEditor((s) => s.doc);
  const canvasView = useEditor((s) => s.canvasView);
  const liveStroke = useEditor((s) => s.liveStroke);
  const setCanvasView = useEditor((s) => s.setCanvasView);
  const setLiveStroke = useEditor((s) => s.setLiveStroke);
  const commitStroke = useEditor((s) => s.commitStroke);
  const updateTransform = useEditor((s) => s.updateTransform);
  const pushHistory = useEditor((s) => s.pushHistory);

  const pressureSim = useRef(new PressureSimulator()).current;
  const draftStroke = useRef<Stroke | null>(null);
  const historyGuard = useRef({ pushed: false });
  const dragStart = useRef<{ x: number; y: number; tx: number; ty: number } | null>(null);
  const pinchStart = useRef<{ scale: number } | null>(null);
  const rotateStart = useRef<number | null>(null);

  const beginTransformHistory = useCallback(() => {
    if (!historyGuard.current.pushed) {
      pushHistory();
      historyGuard.current.pushed = true;
    }
  }, [pushHistory]);

  const endTransformHistory = useCallback(() => {
    historyGuard.current.pushed = false;
    dragStart.current = null;
    pinchStart.current = null;
    rotateStart.current = null;
  }, []);

  const onLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const { width, height } = e.nativeEvent.layout;
      if (width === 0 || height === 0) return;
      const fit = Math.min(width / doc.width, height / doc.height) * 0.96;
      setCanvasView({
        width,
        height,
        fit,
        offsetX: (width - doc.width * fit) / 2,
        offsetY: (height - doc.height * fit) / 2,
      });
    },
    [doc.width, doc.height, setCanvasView],
  );

  // ——— Pan: çizim (draw/erase) veya taşıma (select) ———
  // onStart = jest gerçekten hareketle aktifleştiğinde çalışır;
  // böylece tek dokunuşlar yanlışlıkla darbe başlatmaz.
  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .minDistance(2)
        .maxPointers(1)
        .onStart((e) => {
          try {
            const state = useEditor.getState();
            const view = state.canvasView;
            const { x, y } = toDocPoint(view, e.x, e.y);

            if (state.tool === 'draw' || state.tool === 'erase') {
              pressureSim.reset();
              const p = pressureSim.sample(x, y, (e as { force?: number }).force);
              draftStroke.current = {
                id: nextId('stroke'),
                points: [p],
                color: state.brush.color,
                size: state.brush.size,
                opacity: state.brush.opacity,
                erase: state.tool === 'erase',
              };
              setLiveStroke({ ...draftStroke.current });
            } else if (state.tool === 'select') {
              const hit = hitTest(state.doc.layers, x, y);
              state.selectLayer(hit);
              if (hit) {
                const layer = state.doc.layers.find((l) => l.id === hit);
                if (layer) {
                  beginTransformHistory();
                  dragStart.current = {
                    x,
                    y,
                    tx: layer.transform.x,
                    ty: layer.transform.y,
                  };
                }
              }
            }
          } catch (err) {
            console.warn('[jest:pan:start]', err);
          }
        })
        .onUpdate((e) => {
          try {
            const view = useEditor.getState().canvasView;
            const { x, y } = toDocPoint(view, e.x, e.y);
            const draft = draftStroke.current;

            if (draft) {
              const last = draft.points[draft.points.length - 1];
              // Çok yakın noktaları atla (dokunmatik gürültü)
              if (Math.hypot(x - last.x, y - last.y) < 1.2) return;
              draft.points.push(pressureSim.sample(x, y, (e as { force?: number }).force));
              setLiveStroke({ ...draft, points: [...draft.points] });
              return;
            }

            const start = dragStart.current;
            if (start) {
              const state = useEditor.getState();
              if (!state.doc.selectedLayerId) return;
              updateTransform(state.doc.selectedLayerId, {
                x: start.tx + (x - start.x),
                y: start.ty + (y - start.y),
              });
            }
          } catch (err) {
            console.warn('[jest:pan:update]', err);
          }
        })
        .onFinalize(() => {
          try {
            const draft = draftStroke.current;
            draftStroke.current = null;
            if (draft) {
              if (draft.points.length === 0) {
                setLiveStroke(null);
              } else {
                draft.points = smoothPoints(draft.points);
                commitStroke(draft);
              }
            }
          } catch (err) {
            console.warn('[jest:pan:finalize]', err);
          }
          endTransformHistory();
        }),
    [beginTransformHistory, endTransformHistory, commitStroke, pressureSim, setLiveStroke, updateTransform],
  );

  // ——— Pinch: ölçek ———
  const pinchGesture = useMemo(
    () =>
      Gesture.Pinch()
        .onBegin(() => {
          try {
            const state = useEditor.getState();
            if (state.tool !== 'select' || !state.doc.selectedLayerId) return;
            const layer = state.doc.layers.find((l) => l.id === state.doc.selectedLayerId);
            if (!layer) return;
            beginTransformHistory();
            pinchStart.current = { scale: layer.transform.scale };
          } catch (err) {
            console.warn('[jest:pinch:begin]', err);
          }
        })
        .onUpdate((e) => {
          try {
            const start = pinchStart.current;
            const state = useEditor.getState();
            if (!start || !state.doc.selectedLayerId) return;
            updateTransform(state.doc.selectedLayerId, {
              scale: Math.max(0.05, Math.min(20, start.scale * e.scale)),
            });
          } catch (err) {
            console.warn('[jest:pinch:update]', err);
          }
        })
        .onFinalize(endTransformHistory),
    [beginTransformHistory, endTransformHistory, updateTransform],
  );

  // ——— Rotation: iki parmakla döndürme ———
  const rotationGesture = useMemo(
    () =>
      Gesture.Rotation()
        .onBegin(() => {
          try {
            const state = useEditor.getState();
            if (state.tool !== 'select' || !state.doc.selectedLayerId) return;
            const layer = state.doc.layers.find((l) => l.id === state.doc.selectedLayerId);
            if (!layer) return;
            beginTransformHistory();
            rotateStart.current = layer.transform.rotation;
          } catch (err) {
            console.warn('[jest:rotate:begin]', err);
          }
        })
        .onUpdate((e) => {
          try {
            const state = useEditor.getState();
            if (rotateStart.current === null || !state.doc.selectedLayerId) return;
            updateTransform(state.doc.selectedLayerId, {
              rotation: rotateStart.current + e.rotation,
            });
          } catch (err) {
            console.warn('[jest:rotate:update]', err);
          }
        })
        .onFinalize(endTransformHistory),
    [beginTransformHistory, endTransformHistory, updateTransform],
  );

  // ——— Tek dokunuş: nokta çiz / seçim / renk seçimi ———
  const tapGesture = useMemo(
    () =>
      Gesture.Tap()
        .maxDuration(250)
        .onEnd((e, success) => {
          if (!success) return;
          try {
            const state = useEditor.getState();
            const view = state.canvasView;
            const { x, y } = toDocPoint(view, e.x, e.y);

            if (state.colorPickMode) {
              // Renk seçimi BackgroundPanel'den gelen preview üzerinden yapılır;
              // burada yalnızca seçimi bırak
              state.setColorPickMode(false);
              return;
            }

            if (state.tool === 'draw' || state.tool === 'erase') {
              // Tek dokunuş = nokta darbesi
              pressureSim.reset();
              const p = pressureSim.sample(x, y, (e as { force?: number }).force);
              commitStroke({
                id: nextId('stroke'),
                points: [p],
                color: state.brush.color,
                size: state.brush.size,
                opacity: state.brush.opacity,
                erase: state.tool === 'erase',
              });
              return;
            }

            if (state.tool === 'select') {
              state.selectLayer(hitTest(state.doc.layers, x, y));
            }
          } catch (err) {
            console.warn('[jest:tap]', err);
          }
        }),
    [commitStroke, pressureSim],
  );

  const composed = useMemo(
    () => Gesture.Simultaneous(panGesture, pinchGesture, rotationGesture, tapGesture),
    [panGesture, pinchGesture, rotationGesture, tapGesture],
  );

  const fitTransform = useMemo(
    () => [
      { translateX: canvasView.offsetX },
      { translateY: canvasView.offsetY },
      { scale: canvasView.fit },
    ],
    [canvasView.offsetX, canvasView.offsetY, canvasView.fit],
  );

  return (
    <View style={styles.root} onLayout={onLayout} collapsable={false}>
      <GestureDetector gesture={composed}>
        <View style={styles.gestureArea}>
          <Canvas style={styles.canvas}>
            <Group transform={fitTransform}>
              <PosterContent doc={doc} liveStroke={liveStroke} />
            </Group>
          </Canvas>
        </View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0B0A14',
  },
  gestureArea: {
    flex: 1,
  },
  canvas: {
    flex: 1,
  },
});
