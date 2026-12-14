/**
 * Editör durum yönetimi (zustand) — belge, araçlar ve geri/alma geçmişi.
 * Doküman güncellemeleri değişmezdir; geçmiş yalnızca anlamlı işlemlerde
 * (darbe sonu, stil değişikliği, dönüşüm sonu) yığına eklenir.
 */

import { create } from 'zustand';

import type {
  Background,
  BrushSettings,
  CanvasView,
  DrawLayer,
  Effects,
  ImageLayer,
  Layer,
  PosterDoc,
  Stroke,
  TextLayer,
  TextStyleSpec,
  Tool,
  Transform,
} from '../types';
import { defaultEffects, defaultTextStyle } from '../types';

let idCounter = 0;
export const nextId = (prefix: string): string => `${prefix}-${Date.now().toString(36)}-${(idCounter++).toString(36)}`;

const HISTORY_LIMIT = 40;

export interface CanvasPreset {
  name: string;
  width: number;
  height: number;
}

export const CANVAS_PRESETS: CanvasPreset[] = [
  { name: 'Sosyal Kare', width: 1080, height: 1080 },
  { name: 'Story / Reels', width: 1080, height: 1920 },
  { name: 'Portre Gönderi', width: 1080, height: 1350 },
  { name: 'A4 Afiş', width: 1240, height: 1754 },
];

export function createDoc(width: number, height: number): PosterDoc {
  return {
    width,
    height,
    background: {
      color: '#F5F0E8',
      gradient: null,
      processedBase64: null,
      sourceUri: null,
      effects: { ...defaultEffects },
    },
    layers: [],
    selectedLayerId: null,
  };
}

function cloneDoc(doc: PosterDoc): PosterDoc {
  return {
    ...doc,
    background: { ...doc.background, effects: { ...doc.background.effects } },
    layers: doc.layers.map((l) => ({
      ...l,
      transform: { ...l.transform },
      ...(l.type === 'draw' ? { strokes: l.strokes } : {}),
      ...(l.type === 'image' ? { effects: { ...l.effects } } : {}),
      ...(l.type === 'text' ? { style: { ...l.style } } : {}),
    })) as Layer[],
  };
}

const centerTransform = (doc: PosterDoc): Transform => ({
  x: doc.width / 2,
  y: doc.height / 2,
  scale: 1,
  rotation: 0,
});

export interface EditorState {
  doc: PosterDoc;
  tool: Tool;
  brush: BrushSettings;
  canvasView: CanvasView;
  /** Geçici çizim sırasında canlı darbe (ekran koordinatı DEĞİL, doküman koordinatı) */
  liveStroke: Stroke | null;
  /** Arka plan kaldırma için renk seçim modu */
  colorPickMode: boolean;
  past: PosterDoc[];
  future: PosterDoc[];

  // — belge —
  newDoc: (width: number, height: number) => void;
  pushHistory: () => void;
  undo: () => void;
  redo: () => void;

  // — araçlar —
  setTool: (tool: Tool) => void;
  setBrush: (patch: Partial<BrushSettings>) => void;
  setCanvasView: (view: CanvasView) => void;
  setColorPickMode: (on: boolean) => void;

  // — katmanlar —
  selectLayer: (id: string | null) => void;
  addImageLayer: (params: {
    sourceUri: string | null;
    processedBase64: string | null;
    width: number;
    height: number;
  }) => string;
  addTextLayer: (text?: string) => string;
  ensureDrawLayer: () => string;
  commitStroke: (stroke: Stroke) => void;
  setLiveStroke: (stroke: Stroke | null) => void;
  updateLayer: (id: string, patch: Partial<Layer>, opts?: { history?: boolean }) => void;
  updateTransform: (id: string, patch: Partial<Transform>) => void;
  updateTextStyle: (id: string, patch: Partial<TextStyleSpec>) => void;
  updateLayerEffects: (id: string, patch: Partial<Effects>) => void;
  replaceLayerImage: (id: string, processedBase64: string | null) => void;
  removeLayer: (id: string) => void;
  duplicateLayer: (id: string) => void;
  reorderLayer: (id: string, dir: 'up' | 'down') => void;

  // — arka plan —
  setBackground: (patch: Partial<Background>, opts?: { history?: boolean }) => void;

  // — hata ayıklama —
  debugMode: 'guvenli' | 'yol';
  setDebugMode: (m: 'guvenli' | 'yol') => void;
}

export const useEditor = create<EditorState>((set, get) => ({
  doc: createDoc(CANVAS_PRESETS[1].width, CANVAS_PRESETS[1].height),
  tool: 'draw',
  brush: { color: '#FF4D8D', size: 28, opacity: 1 },
  canvasView: { width: 0, height: 0, fit: 1, offsetX: 0, offsetY: 0 },
  liveStroke: null,
  colorPickMode: false,
  debugMode: 'guvenli',
  past: [],
  future: [],

  newDoc: (width, height) => {
    set({ doc: createDoc(width, height), past: [], future: [], liveStroke: null, tool: 'draw' });
  },

  pushHistory: () => {
    const { doc, past } = get();
    const nextPast = [...past, cloneDoc(doc)];
    set({
      past: nextPast.slice(-HISTORY_LIMIT),
      future: [],
    });
  },

  undo: () => {
    const { past, future, doc } = get();
    if (past.length === 0) return;
    const prev = past[past.length - 1];
    set({
      doc: prev,
      past: past.slice(0, -1),
      future: [cloneDoc(doc), ...future].slice(0, HISTORY_LIMIT),
      liveStroke: null,
    });
  },

  redo: () => {
    const { past, future, doc } = get();
    if (future.length === 0) return;
    const next = future[0];
    set({
      doc: next,
      future: future.slice(1),
      past: [...past, cloneDoc(doc)].slice(-HISTORY_LIMIT),
      liveStroke: null,
    });
  },

  setTool: (tool) => set({ tool, liveStroke: null, colorPickMode: false }),
  setBrush: (patch) => set((s) => ({ brush: { ...s.brush, ...patch } })),
  setCanvasView: (view) => set({ canvasView: view }),
  setColorPickMode: (on) => set({ colorPickMode: on }),
  setDebugMode: (m) => set({ debugMode: m }),

  selectLayer: (id) =>
    set((s) => ({ doc: { ...s.doc, selectedLayerId: id } })),

  addImageLayer: ({ sourceUri, processedBase64, width, height }) => {
    const { doc } = get();
    get().pushHistory();
    const id = nextId('img');
    // Görseli tuvalin %80'ine sığdır
    const scale = Math.min((doc.width * 0.8) / width, (doc.height * 0.8) / height, 1);
    const layer: ImageLayer = {
      id,
      type: 'image',
      name: 'Görsel',
      visible: true,
      opacity: 1,
      transform: { ...centerTransform(doc), x: doc.width / 2, y: doc.height / 2 },
      sourceUri,
      processedBase64,
      width: width * scale,
      height: height * scale,
      effects: { ...defaultEffects },
    };
    set((s) => ({
      doc: {
        ...s.doc,
        layers: [...s.doc.layers, layer],
        selectedLayerId: id,
      },
    }));
    return id;
  },

  addTextLayer: (text = 'Metin') => {
    const { doc } = get();
    get().pushHistory();
    const id = nextId('txt');
    const layer: TextLayer = {
      id,
      type: 'text',
      name: `Metin: ${text.slice(0, 12)}`,
      visible: true,
      opacity: 1,
      transform: centerTransform(doc),
      text,
      style: { ...defaultTextStyle },
    };
    set((s) => ({
      doc: { ...s.doc, layers: [...s.doc.layers, layer], selectedLayerId: id },
      tool: 'select',
    }));
    return id;
  },

  ensureDrawLayer: () => {
    const { doc } = get();
    // Etkin çizim katmanı: en üstteki çizim katmanı, yoksa yeni oluştur
    const topDraw = [...doc.layers].reverse().find((l): l is DrawLayer => l.type === 'draw');
    if (topDraw) return topDraw.id;
    const id = nextId('draw');
    const layer: DrawLayer = {
      id,
      type: 'draw',
      name: 'Çizim',
      visible: true,
      opacity: 1,
      transform: { x: 0, y: 0, scale: 1, rotation: 0 },
      strokes: [],
    };
    set((s) => ({ doc: { ...s.doc, layers: [...s.doc.layers, layer] } }));
    return id;
  },

  commitStroke: (stroke) => {
    const layerId = get().ensureDrawLayer();
    get().pushHistory();
    set((s) => ({
      liveStroke: null,
      doc: {
        ...s.doc,
        layers: s.doc.layers.map((l) =>
          l.id === layerId && l.type === 'draw'
            ? { ...l, strokes: [...l.strokes, stroke] }
            : l,
        ),
      },
    }));
  },

  setLiveStroke: (stroke) => set({ liveStroke: stroke }),

  updateLayer: (id, patch, opts) => {
    if (opts?.history !== false) get().pushHistory();
    set((s) => ({
      doc: {
        ...s.doc,
        layers: s.doc.layers.map((l) => (l.id === id ? ({ ...l, ...patch } as Layer) : l)),
      },
    }));
  },

  updateTransform: (id, patch) => {
    // Canlı sürükleme: geçmişe yalnızca jest sonunda yazılır
    set((s) => ({
      doc: {
        ...s.doc,
        layers: s.doc.layers.map((l) =>
          l.id === id ? { ...l, transform: { ...l.transform, ...patch } } : l,
        ),
      },
    }));
  },

  updateTextStyle: (id, patch) => {
    get().pushHistory();
    set((s) => ({
      doc: {
        ...s.doc,
        layers: s.doc.layers.map((l) =>
          l.id === id && l.type === 'text' ? { ...l, style: { ...l.style, ...patch } } : l,
        ),
      },
    }));
  },

  updateLayerEffects: (id, patch) => {
    get().pushHistory();
    set((s) => ({
      doc: {
        ...s.doc,
        layers: s.doc.layers.map((l) =>
          l.id === id && l.type === 'image' ? { ...l, effects: { ...l.effects, ...patch } } : l,
        ),
      },
    }));
  },

  replaceLayerImage: (id, processedBase64) => {
    get().pushHistory();
    set((s) => ({
      doc: {
        ...s.doc,
        layers: s.doc.layers.map((l) =>
          l.id === id && l.type === 'image' ? { ...l, processedBase64 } : l,
        ),
      },
    }));
  },

  removeLayer: (id) => {
    get().pushHistory();
    set((s) => ({
      doc: {
        ...s.doc,
        layers: s.doc.layers.filter((l) => l.id !== id),
        selectedLayerId: s.doc.selectedLayerId === id ? null : s.doc.selectedLayerId,
      },
    }));
  },

  duplicateLayer: (id) => {
    const { doc } = get();
    const layer = doc.layers.find((l) => l.id === id);
    if (!layer) return;
    get().pushHistory();
    const copy: Layer = {
      ...cloneDoc({ ...doc, layers: [layer] }).layers[0],
      id: nextId(layer.type),
      name: `${layer.name} kopya`,
      transform: { ...layer.transform, x: layer.transform.x + 40, y: layer.transform.y + 40 },
    } as Layer;
    set((s) => ({
      doc: { ...s.doc, layers: [...s.doc.layers, copy], selectedLayerId: copy.id },
    }));
  },

  reorderLayer: (id, dir) => {
    const { doc } = get();
    const idx = doc.layers.findIndex((l) => l.id === id);
    const target = dir === 'up' ? idx + 1 : idx - 1;
    if (idx < 0 || target < 0 || target >= doc.layers.length) return;
    get().pushHistory();
    const layers = [...doc.layers];
    [layers[idx], layers[target]] = [layers[target], layers[idx]];
    set((s) => ({ doc: { ...s.doc, layers } }));
  },

  setBackground: (patch, opts) => {
    if (opts?.history !== false) get().pushHistory();
    set((s) => ({
      doc: {
        ...s.doc,
        background: { ...s.doc.background, ...patch },
      },
    }));
  },
}));

/** Doküman koordinatına çevir */
export function toDocPoint(view: CanvasView, x: number, y: number): { x: number; y: number } {
  // Geçersiz görünüm ölçüleri sonsuz/NaN koordinat üretmesin
  const fit = Number.isFinite(view.fit) && view.fit !== 0 ? view.fit : 1;
  const ox = Number.isFinite(view.offsetX) ? view.offsetX : 0;
  const oy = Number.isFinite(view.offsetY) ? view.offsetY : 0;
  return {
    x: (x - ox) / fit,
    y: (y - oy) / fit,
  };
}

/** Görünüm koordinatına çevir */
export function toViewPoint(view: CanvasView, x: number, y: number): { x: number; y: number } {
  return {
    x: x * view.fit + view.offsetX,
    y: y * view.fit + view.offsetY,
  };
}
