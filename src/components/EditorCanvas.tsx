/**
 * Editör tuvali — Skia sahnesi + jest işleme (çizim, seçme, dönüştürme).
 *
 * v1.0.3: Jestler React Native'in yerleşik PanResponder'ı ile işlenir
 * (native jest motoru kullanılmaz). Her adım crashLog'a yazılır; native
 * bir çökme olursa bir sonraki açılışta tam kapanma noktası görünür.
 */

import React, { useCallback, useMemo, useRef } from 'react';
import {
  PanResponder,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type PanResponderGestureState,
  type GestureResponderEvent,
} from 'react-native';
import { Canvas, Group } from '@shopify/react-native-skia';

import { logStep } from '../core/crashLog';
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

// ——— Yardımcılar ———

interface TouchInfo {
  pageX: number;
  pageY: number;
  locationX: number;
  locationY: number;
  force?: number;
}

function touchesOf(e: GestureResponderEvent): TouchInfo[] {
  const t = e.nativeEvent.touches as unknown as TouchInfo[];
  return Array.isArray(t) ? t : [];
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
  const pinchStart = useRef<{
    dist: number;
    angle: number;
    scale: number;
    rotation: number;
  } | null>(null);
  const tapStart = useRef<{ t: number; x: number; y: number } | null>(null);
  const moved = useRef(false);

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

  // ——— Jest mantığı ———

  const handleGrant = useCallback(
    (e: GestureResponderEvent) => {
      logStep('jest:dokunma');
      try {
        const state = useEditor.getState();
        const t = touchesOf(e)[0];
        const lx = t?.locationX ?? e.nativeEvent.locationX;
        const ly = t?.locationY ?? e.nativeEvent.locationY;
        const { x, y } = toDocPoint(state.canvasView, lx, ly);
        tapStart.current = { t: Date.now(), x: lx, y: ly };
        moved.current = false;

        if (state.tool === 'draw' || state.tool === 'erase') {
          logStep('cizim:basla');
          pressureSim.reset();
          const p = pressureSim.sample(x, y, t?.force);
          draftStroke.current = {
            id: nextId('stroke'),
            points: [p],
            color: state.brush.color,
            size: state.brush.size,
            opacity: state.brush.opacity,
            erase: state.tool === 'erase',
          };
          setLiveStroke({ ...draftStroke.current });
          logStep('cizim:canli-yayin');
        }
      } catch (err) {
        console.warn('[jest:grant]', err);
        logStep('hata:grant');
      }
    },
    [pressureSim, setLiveStroke],
  );

  const handleMove = useCallback(
    (e: GestureResponderEvent, _g: PanResponderGestureState) => {
      try {
        const touches = touchesOf(e);
        const state = useEditor.getState();

        // İki parmak: yakınlaştır + döndür (aynı anda)
        if (touches.length >= 2) {
          const [t0, t1] = touches;
          const dist = Math.hypot(t1.pageX - t0.pageX, t1.pageY - t0.pageY);
          const angle = Math.atan2(t1.pageY - t0.pageY, t1.pageX - t0.pageX);
          if (dist < 1) return;

          if (!pinchStart.current) {
            logStep('jest:iki-parmak');
            // Devam eden çizim varsa tamamla
            if (draftStroke.current) {
              const draft = draftStroke.current;
              draftStroke.current = null;
              draft.points = smoothPoints(draft.points);
              commitStroke(draft);
            }
            const sel = state.doc.selectedLayerId
              ? state.doc.layers.find((l) => l.id === state.doc.selectedLayerId)
              : null;
            if (state.tool === 'select' && sel) {
              beginTransformHistory();
              pinchStart.current = {
                dist,
                angle,
                scale: sel.transform.scale,
                rotation: sel.transform.rotation,
              };
            }
            return;
          }

          const start = pinchStart.current;
          if (state.doc.selectedLayerId) {
            updateTransform(state.doc.selectedLayerId, {
              scale: Math.max(0.05, Math.min(20, start.scale * (dist / start.dist))),
              rotation: start.rotation + (angle - start.angle),
            });
          }
          return;
        }

        const t = touches[0];
        const lx = t?.locationX ?? e.nativeEvent.locationX;
        const ly = t?.locationY ?? e.nativeEvent.locationY;
        const { x, y } = toDocPoint(state.canvasView, lx, ly);

        if (tapStart.current && Math.hypot(lx - tapStart.current.x, ly - tapStart.current.y) > 8) {
          moved.current = true;
        }

        const draft = draftStroke.current;
        if (draft) {
          const last = draft.points[draft.points.length - 1];
          if (Math.hypot(x - last.x, y - last.y) < 1.2) return;
          draft.points.push(pressureSim.sample(x, y, t?.force));
          setLiveStroke({ ...draft, points: [...draft.points] });
          return;
        }

        // Seçim: taşıma
        if (state.tool === 'select') {
          if (!dragStart.current && moved.current) {
            // İlk anlamlı hareket: hedefi seç ve sürüklemeyi başlat
            const hit = hitTest(state.doc.layers, x, y);
            state.selectLayer(hit);
            const layer = hit ? state.doc.layers.find((l) => l.id === hit) : null;
            if (layer) {
              beginTransformHistory();
              dragStart.current = {
                x,
                y,
                tx: layer.transform.x,
                ty: layer.transform.y,
              };
              logStep('jest:surukleme-basla');
            }
          }
          const start = dragStart.current;
          if (start && state.doc.selectedLayerId) {
            updateTransform(state.doc.selectedLayerId, {
              x: start.tx + (x - start.x),
              y: start.ty + (y - start.y),
            });
          }
        }
      } catch (err) {
        console.warn('[jest:move]', err);
        logStep('hata:move');
      }
    },
    [beginTransformHistory, commitStroke, pressureSim, setLiveStroke, updateTransform],
  );

  const handleRelease = useCallback(() => {
    logStep('jest:birakma');
    try {
      const state = useEditor.getState();

      // Canlı çizimi tamamla
      const draft = draftStroke.current;
      draftStroke.current = null;
      if (draft) {
        logStep(`cizim:tamamla-${draft.points.length}-nokta`);
        draft.points = smoothPoints(draft.points);
        commitStroke(draft);
        logStep('cizim:islem-tamam');
      }

      // Kısa dokunuş = nokta / seçim
      const tap = tapStart.current;
      if (tap && !moved.current && Date.now() - tap.t <= 250 && !draft) {
        const { x, y } = toDocPoint(state.canvasView, tap.x, tap.y);
        if (state.colorPickMode) {
          state.setColorPickMode(false);
        } else if (state.tool === 'select') {
          logStep('jest:tek-dokunus-secim');
          state.selectLayer(hitTest(state.doc.layers, x, y));
        }
      }
    } catch (err) {
      console.warn('[jest:release]', err);
      logStep('hata:release');
    }
    tapStart.current = null;
    moved.current = false;
    endTransformHistory();
  }, [commitStroke, endTransformHistory]);

  const responder = useMemo(() => {
    logStep('jest:panresponder-kur');
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: handleGrant,
      onPanResponderMove: handleMove,
      onPanResponderRelease: handleRelease,
      onPanResponderTerminate: handleRelease,
    });
  }, [handleGrant, handleMove, handleRelease]);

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
      <View style={styles.gestureArea} {...responder.panHandlers}>
        <Canvas style={styles.canvas}>
          <Group transform={fitTransform}>
            <PosterContent doc={doc} liveStroke={liveStroke} />
          </Group>
        </Canvas>
      </View>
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
