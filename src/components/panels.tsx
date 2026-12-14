/**
 * Araç panelleri — fırça, tipografi, efektler, arka plan ve katmanlar.
 * Alt sayfa (bottom sheet) düzeninde sunulur.
 */

import Slider from '@react-native-community/slider';
import * as ImagePicker from 'expo-image-picker';
import React, { useCallback, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import { applyBackgroundRemoval, rgbToHex, sampleCornerColor } from '../core/backgroundOps';
import { base64ToSkImage } from '../core/pixels';
import { getBase64Image } from './PosterContent';
import { colors, fontSizes, gradientPresets, radii, spacing, swatches } from '../theme';
import { useEditor } from '../state/store';
import { FONT_CHOICES } from '../fonts';
import type { Effects, ImageLayer, Layer, TextLayer, Tool } from '../types';

// ——— Ortak parçalar ———

function PanelTitle({ children }: { children: React.ReactNode }) {
  return <Text style={styles.title}>{children}</Text>;
}

function Row({ children, style }: { children: React.ReactNode; style?: object }) {
  return <View style={[styles.row, style]}>{children}</View>;
}

function MySlider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
}) {
  return (
    <View style={styles.sliderBlock}>
      <Row style={styles.sliderHeader}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.value}>{format ? format(value) : Math.round(value)}</Text>
      </Row>
      <Slider
        style={styles.slider}
        minimumValue={min}
        maximumValue={max}
        step={step}
        value={value}
        onValueChange={onChange}
        minimumTrackTintColor={colors.accent}
        maximumTrackTintColor={colors.border}
        thumbTintColor={colors.accent}
      />
    </View>
  );
}

function SwatchGrid({ onPick }: { onPick: (color: string) => void }) {
  return (
    <View style={styles.swatchGrid}>
      {swatches.map((c) => (
        <TouchableOpacity
          key={c}
          style={[styles.swatch, { backgroundColor: c }]}
          onPress={() => onPick(c)}
        />
      ))}
    </View>
  );
}

function ActionButton({
  label,
  onPress,
  variant = 'default',
  disabled,
}: {
  label: string;
  onPress: () => void;
  variant?: 'default' | 'primary' | 'danger' | 'accent';
  disabled?: boolean;
}) {
  return (
    <TouchableOpacity
      style={[
        styles.button,
        variant === 'primary' && styles.buttonPrimary,
        variant === 'danger' && styles.buttonDanger,
        variant === 'accent' && styles.buttonAccent,
        disabled && styles.buttonDisabled,
      ]}
      onPress={onPress}
      disabled={disabled}
    >
      <Text
        style={[
          styles.buttonText,
          (variant === 'primary' || variant === 'danger' || variant === 'accent') && styles.buttonTextLight,
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

function LayerOpsBar({ layer }: { layer: Layer | null }) {
  const updateLayer = useEditor((s) => s.updateLayer);
  const removeLayer = useEditor((s) => s.removeLayer);
  const duplicateLayer = useEditor((s) => s.duplicateLayer);
  const reorderLayer = useEditor((s) => s.reorderLayer);

  if (!layer) return null;
  return (
    <View>
      <MySlider
        label="Katman Şeffaflığı"
        value={layer.opacity}
        min={0}
        max={1}
        step={0.01}
        onChange={(v) => updateLayer(layer.id, { opacity: v } as Partial<Layer>, { history: false })}
        format={(v) => `%${Math.round(v * 100)}`}
      />
      <Row>
        <ActionButton label="Yukarı" onPress={() => reorderLayer(layer.id, 'up')} />
        <ActionButton label="Aşağı" onPress={() => reorderLayer(layer.id, 'down')} />
        <ActionButton label="Çoğalt" onPress={() => duplicateLayer(layer.id)} />
        <ActionButton label="Sil" variant="danger" onPress={() => removeLayer(layer.id)} />
      </Row>
    </View>
  );
}

// ——— Fırça paneli ———

export function BrushPanel() {
  const brush = useEditor((s) => s.brush);
  const setBrush = useEditor((s) => s.setBrush);
  const tool = useEditor((s) => s.tool);

  return (
    <ScrollView style={styles.panel} contentContainerStyle={styles.panelContent}>
      <PanelTitle>{tool === 'erase' ? 'Silgi' : 'Fırça'}</PanelTitle>
      <SwatchGrid onPick={(color) => setBrush({ color })} />
      <MySlider
        label="Fırça Boyutu"
        value={brush.size}
        min={2}
        max={180}
        onChange={(v) => setBrush({ size: v })}
        format={(v) => `${Math.round(v)} px`}
      />
      <MySlider
        label="Opaklık"
        value={brush.opacity}
        min={0.05}
        max={1}
        step={0.01}
        onChange={(v) => setBrush({ opacity: v })}
        format={(v) => `%${Math.round(v * 100)}`}
      />
      <Text style={styles.hint}>
        Stylus kalemle çizim yaparken çizgi kalınlığı basıncınıza göre değişir.
      </Text>
    </ScrollView>
  );
}

// ——— Tipografi paneli ———

export function TextPanel() {
  const doc = useEditor((s) => s.doc);
  const addTextLayer = useEditor((s) => s.addTextLayer);
  const updateTextStyle = useEditor((s) => s.updateTextStyle);
  const updateLayer = useEditor((s) => s.updateLayer);
  const selected = doc.layers.find((l) => l.id === doc.selectedLayerId);
  const textLayer = selected && selected.type === 'text' ? (selected as TextLayer) : null;

  return (
    <ScrollView style={styles.panel} contentContainerStyle={styles.panelContent}>
      <PanelTitle>Tipografi</PanelTitle>
      {!textLayer ? (
        <Row>
          <ActionButton label="+ Metin Ekle" variant="primary" onPress={() => addTextLayer('Afiş Başlığı')} />
        </Row>
      ) : (
        <>
          <TextInput
            style={styles.textInput}
            value={textLayer.text}
            onChangeText={(v) => updateLayer(textLayer.id, { text: v, name: `Metin: ${v.slice(0, 12)}` } as Partial<Layer>, { history: false })}
            onEndEditing={() => updateLayer(textLayer.id, {} as Partial<Layer>)}
            multiline
            placeholder="Metin yazın..."
            placeholderTextColor={colors.textDim}
          />
          <Text style={styles.label}>Yazı Tipi</Text>
          <View style={styles.fontGrid}>
            {FONT_CHOICES.map((f) => (
              <TouchableOpacity
                key={f.key}
                style={[
                  styles.fontChip,
                  textLayer.style.fontFamily === f.key && styles.fontChipActive,
                ]}
                onPress={() => updateTextStyle(textLayer.id, { fontFamily: f.key })}
              >
                <Text
                  style={[
                    styles.fontChipText,
                    textLayer.style.fontFamily === f.key && styles.fontChipTextActive,
                  ]}
                >
                  {f.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <MySlider
            label="Boyut"
            value={textLayer.style.fontSize}
            min={12}
            max={420}
            onChange={(v) => updateTextStyle(textLayer.id, { fontSize: v })}
            format={(v) => `${Math.round(v)} pt`}
          />
          <MySlider
            label="Harf Aralığı"
            value={textLayer.style.letterSpacing}
            min={-10}
            max={50}
            onChange={(v) => updateTextStyle(textLayer.id, { letterSpacing: v })}
            format={(v) => `${Math.round(v)} px`}
          />
          <MySlider
            label="Satır Yüksekliği"
            value={textLayer.style.lineHeight}
            min={0.8}
            max={2.5}
            step={0.05}
            onChange={(v) => updateTextStyle(textLayer.id, { lineHeight: v })}
            format={(v) => `${v.toFixed(2)}x`}
          />
          <Text style={styles.label}>Hizalama</Text>
          <Row>
            {(['left', 'center', 'right'] as const).map((a) => (
              <TouchableOpacity
                key={a}
                style={[styles.chip, textLayer.style.align === a && styles.chipActive]}
                onPress={() => updateTextStyle(textLayer.id, { align: a })}
              >
                <Text style={styles.chipText}>{a === 'left' ? 'Sol' : a === 'center' ? 'Orta' : 'Sağ'}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              style={[styles.chip, textLayer.style.uppercase && styles.chipActive]}
              onPress={() => updateTextStyle(textLayer.id, { uppercase: !textLayer.style.uppercase })}
            >
              <Text style={styles.chipText}>BÜYÜK HARF</Text>
            </TouchableOpacity>
          </Row>
          <Text style={styles.label}>Metin Rengi</Text>
          <SwatchGrid onPick={(color) => updateTextStyle(textLayer.id, { color })} />
          <MySlider
            label="Kontur Kalınlığı"
            value={textLayer.style.strokeWidth}
            min={0}
            max={30}
            onChange={(v) => updateTextStyle(textLayer.id, { strokeWidth: v })}
            format={(v) => `${Math.round(v)} px`}
          />
          {textLayer.style.strokeWidth > 0 && (
            <>
              <Text style={styles.label}>Kontur Rengi</Text>
              <SwatchGrid onPick={(color) => updateTextStyle(textLayer.id, { strokeColor: color })} />
            </>
          )}
          <Row>
            <TouchableOpacity
              style={[styles.chip, textLayer.style.shadow && styles.chipActive]}
              onPress={() => updateTextStyle(textLayer.id, { shadow: !textLayer.style.shadow })}
            >
              <Text style={styles.chipText}>Gölge</Text>
            </TouchableOpacity>
          </Row>
          {textLayer.style.shadow && (
            <MySlider
              label="Gölge Yumuşaklığı"
              value={textLayer.style.shadowBlur}
              min={0}
              max={60}
              onChange={(v) => updateTextStyle(textLayer.id, { shadowBlur: v })}
              format={(v) => `${Math.round(v)} px`}
            />
          )}
          <LayerOpsBar layer={textLayer} />
        </>
      )}
    </ScrollView>
  );
}

// ——— Görüntü paneli ———

export function ImagePanel() {
  const doc = useEditor((s) => s.doc);
  const addImageLayer = useEditor((s) => s.addImageLayer);
  const replaceLayerImage = useEditor((s) => s.replaceLayerImage);
  const selected = doc.layers.find((l) => l.id === doc.selectedLayerId);
  const imageLayer = selected && selected.type === 'image' ? (selected as ImageLayer) : null;
  const [busy, setBusy] = useState(false);

  const pick = useCallback(async (fromCamera: boolean) => {
    try {
      const opts: ImagePicker.ImagePickerOptions = {
        mediaTypes: ['images'],
        quality: 1,
        allowsEditing: false,
      };
      const result = fromCamera
        ? await ImagePicker.launchCameraAsync(opts)
        : await ImagePicker.launchImageLibraryAsync(opts);
      if (result.canceled || result.assets.length === 0) return;
      const asset = result.assets[0];
      addImageLayer({
        sourceUri: asset.uri,
        processedBase64: null,
        width: asset.width ?? 1000,
        height: asset.height ?? 1000,
      });
    } catch (e) {
      console.warn('Görsel seçilemedi', e);
    }
  }, [addImageLayer]);

  const removeBg = useCallback(async () => {
    if (!imageLayer) return;
    setBusy(true);
    try {
      // İşlem için kaynağı SkImage'e çevir
      const img =
        (imageLayer.processedBase64 ? getBase64Image(imageLayer.processedBase64) : null) ??
        null;
      void img;
      // Kaynak görseli base64'e indirip işle (uri tabanlı görsel için snapshot gerekir)
      const source = await loadLayerImage(imageLayer);
      if (!source) {
        setBusy(false);
        return;
      }
      const result = applyBackgroundRemoval(source, {
        tolerance: 0.32,
        feather: 2,
        mode: 'edge',
      });
      if (result.ok && result.base64) {
        replaceLayerImage(imageLayer.id, result.base64);
      }
    } finally {
      setBusy(false);
    }
  }, [imageLayer, replaceLayerImage]);

  return (
    <ScrollView style={styles.panel} contentContainerStyle={styles.panelContent}>
      <PanelTitle>Fotoğraf</PanelTitle>
      <Row>
        <ActionButton label="📷 Kamera" variant="accent" onPress={() => pick(true)} />
        <ActionButton label="🖼 Galeri" variant="primary" onPress={() => pick(false)} />
      </Row>
      {imageLayer ? (
        <>
          <Text style={styles.hint}>
            {busy ? 'Arka plan kaldırılıyor...' : 'Seçili görsel için işlemler:'}
          </Text>
          <Row>
            <ActionButton label="Arka Planı Kaldır" variant="accent" onPress={removeBg} disabled={busy} />
          </Row>
          <LayerOpsBar layer={imageLayer} />
        </>
      ) : (
        <Text style={styles.hint}>
          Fotoğraf eklemek için galeriye gidin. Ekledikten sonra görseli seçip arka planını
          kaldırabilir, efekt verebilirsiniz.
        </Text>
      )}
    </ScrollView>
  );
}

/** Katman görselini SkImage olarak yükler */
async function loadLayerImage(layer: ImageLayer) {
  if (layer.processedBase64) {
    return base64ToSkImage(layer.processedBase64);
  }
  if (layer.sourceUri) {
    // uri'yi fetch + base64 ile SkImage'e çevir
    try {
      const response = await fetch(layer.sourceUri);
      const blob = await response.blob();
      const base64 = await blobToBase64(blob);
      return base64ToSkImage(base64);
    } catch {
      return null;
    }
  }
  return null;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result ?? ''));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

// ——— Efektler paneli ———

const EFFECT_TARGETS: { key: keyof Effects; label: string; min: number; max: number; step: number }[] = [
  { key: 'brightness', label: 'Parlaklık', min: -1, max: 1, step: 0.01 },
  { key: 'contrast', label: 'Kontrast', min: -1, max: 1, step: 0.01 },
  { key: 'saturation', label: 'Doygunluk', min: -1, max: 1, step: 0.01 },
  { key: 'hueRotate', label: 'Ton Döndürme', min: 0, max: 360, step: 1 },
  { key: 'blur', label: 'Bulanıklık', min: 0, max: 50, step: 1 },
  { key: 'grayscale', label: 'Gri Tonlama', min: 0, max: 1, step: 0.01 },
  { key: 'sepia', label: 'Sepya', min: 0, max: 1, step: 0.01 },
];

export function EffectsPanel() {
  const doc = useEditor((s) => s.doc);
  const updateLayerEffects = useEditor((s) => s.updateLayerEffects);
  const setBackground = useEditor((s) => s.setBackground);
  const selected = doc.layers.find((l) => l.id === doc.selectedLayerId);
  const imageLayer = selected && selected.type === 'image' ? (selected as ImageLayer) : null;

  const target = imageLayer ? imageLayer.effects : doc.background.effects;
  const setEffect = (key: keyof Effects, v: number) => {
    if (imageLayer) updateLayerEffects(imageLayer.id, { [key]: v });
    else setBackground({ effects: { ...doc.background.effects, [key]: v } }, { history: false });
  };
  const resetEffects = () => {
    const empty = {
      brightness: 0, contrast: 0, saturation: 0,
      hueRotate: 0, blur: 0, grayscale: 0, sepia: 0,
    };
    if (imageLayer) updateLayerEffects(imageLayer.id, empty);
    else setBackground({ effects: empty });
  };

  return (
    <ScrollView style={styles.panel} contentContainerStyle={styles.panelContent}>
      <PanelTitle>Görüntü Efektleri</PanelTitle>
      <Text style={styles.hint}>
        {imageLayer
          ? `Hedef: ${imageLayer.name} katmanı`
          : 'Bir görsel katmanı seçin veya arka plan efektlerini düzenleyin.'}
      </Text>
      {EFFECT_TARGETS.map((e) => (
        <MySlider
          key={e.key}
          label={e.label}
          value={target[e.key]}
          min={e.min}
          max={e.max}
          step={e.step}
          onChange={(v) => setEffect(e.key, v)}
          format={(v) => (e.step < 1 ? v.toFixed(2) : `${Math.round(v)}`)}
        />
      ))}
      <Row>
        <ActionButton label="Efektleri Sıfırla" onPress={resetEffects} />
      </Row>
    </ScrollView>
  );
}

// ——— Arka plan paneli ———

export function BackgroundPanel() {
  const doc = useEditor((s) => s.doc);
  const setBackground = useEditor((s) => s.setBackground);
  const [busy, setBusy] = useState(false);

  const pickBgImage = useCallback(async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 1,
    });
    if (result.canceled || result.assets.length === 0) return;
    const asset = result.assets[0];
    setBackground({ sourceUri: asset.uri, processedBase64: null });
  }, [setBackground]);

  const removeBgFromBackground = useCallback(async () => {
    if (!doc.background.sourceUri && !doc.background.processedBase64) return;
    setBusy(true);
    try {
      const img = doc.background.processedBase64
        ? getBase64Image(doc.background.processedBase64)
        : null;
      let source = img;
      if (!source && doc.background.sourceUri) {
        const response = await fetch(doc.background.sourceUri);
        const blob = await response.blob();
        source = base64ToSkImage(await blobToBase64(blob));
      }
      if (!source) return;
      const result = applyBackgroundRemoval(source, {
        tolerance: 0.32,
        feather: 2,
        mode: 'edge',
      });
      if (result.ok && result.base64) {
        setBackground({ processedBase64: result.base64 });
      }
    } finally {
      setBusy(false);
    }
  }, [doc.background, setBackground]);

  return (
    <ScrollView style={styles.panel} contentContainerStyle={styles.panelContent}>
      <PanelTitle>Arka Plan</PanelTitle>
      <Text style={styles.label}>Düz Renk</Text>
      <SwatchGrid onPick={(color) => setBackground({ color, gradient: null })} />
      <Text style={styles.label}>Gradyanlar</Text>
      <Row style={styles.wrapRow}>
        {gradientPresets.map((g) => (
          <TouchableOpacity
            key={g.name}
            style={styles.gradientChip}
            onPress={() => setBackground({ gradient: { colors: g.colors, angle: 135 } })}
          >
            <View style={[styles.gradientPreview, { backgroundColor: g.colors[0] }]}>
              <View style={[styles.gradientHalf, { backgroundColor: g.colors[1] }]} />
            </View>
            <Text style={styles.chipText}>{g.name}</Text>
          </TouchableOpacity>
        ))}
      </Row>
      <Text style={styles.label}>Arka Plan Görseli</Text>
      <Row>
        <ActionButton label="🖼 Görsel Seç" variant="primary" onPress={pickBgImage} />
        {(doc.background.sourceUri || doc.background.processedBase64) && (
          <>
            <ActionButton
              label={busy ? 'İşleniyor...' : 'Arka Planı Kaldır'}
              variant="accent"
              onPress={removeBgFromBackground}
              disabled={busy}
            />
            <ActionButton
              label="Görseli Kaldır"
              variant="danger"
              onPress={() => setBackground({ sourceUri: null, processedBase64: null })}
            />
          </>
        )}
      </Row>
    </ScrollView>
  );
}

// ——— Katman listesi (seçim aracı) ———

export function LayerPanel() {
  const doc = useEditor((s) => s.doc);
  const selectLayer = useEditor((s) => s.selectLayer);
  const selected = doc.layers.find((l) => l.id === doc.selectedLayerId) ?? null;

  return (
    <ScrollView style={styles.panel} contentContainerStyle={styles.panelContent}>
      <PanelTitle>Katmanlar</PanelTitle>
      {[...doc.layers].reverse().map((layer) => (
        <TouchableOpacity
          key={layer.id}
          style={[styles.layerRow, layer.id === doc.selectedLayerId && styles.layerRowActive]}
          onPress={() => selectLayer(layer.id)}
        >
          <Text style={styles.layerIcon}>
            {layer.type === 'draw' ? '🖌' : layer.type === 'image' ? '🖼' : '🔤'}
          </Text>
          <Text style={styles.layerName} numberOfLines={1}>
            {layer.name}
          </Text>
          <Text style={styles.layerMeta}>%{Math.round(layer.opacity * 100)}</Text>
        </TouchableOpacity>
      ))}
      {doc.layers.length === 0 && (
        <Text style={styles.hint}>Henüz katman yok. Fırça, metin veya fotoğraf ekleyin.</Text>
      )}
      <LayerOpsBar layer={selected} />
    </ScrollView>
  );
}

// ——— Ana panel yönlendirici ——

export function ActivePanel({ tool }: { tool: Tool }) {
  switch (tool) {
    case 'draw':
    case 'erase':
      return <BrushPanel />;
    case 'text':
      return <TextPanel />;
    case 'image':
      return <ImagePanel />;
    case 'effects':
      return <EffectsPanel />;
    case 'background':
      return <BackgroundPanel />;
    case 'select':
    default:
      return <LayerPanel />;
  }
}

const styles = StyleSheet.create({
  panel: {
    maxHeight: 320,
    backgroundColor: colors.bgPanel,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
  },
  panelContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.sm,
  },
  title: {
    color: colors.text,
    fontSize: fontSizes.lg,
    fontWeight: '700',
    marginBottom: spacing.xs,
  },
  label: {
    color: colors.textDim,
    fontSize: fontSizes.sm,
    marginTop: spacing.sm,
  },
  hint: {
    color: colors.textDim,
    fontSize: fontSizes.sm,
    lineHeight: 18,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    alignItems: 'center',
    marginVertical: spacing.xs,
  },
  wrapRow: {
    gap: spacing.md,
  },
  sliderBlock: {
    marginVertical: spacing.xs,
  },
  sliderHeader: {
    justifyContent: 'space-between',
  },
  slider: {
    width: '100%',
    height: 32,
  },
  value: {
    color: colors.text,
    fontSize: fontSizes.sm,
  },
  swatchGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  swatch: {
    width: 34,
    height: 34,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  button: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  buttonPrimary: {
    backgroundColor: colors.accentAlt,
    borderColor: colors.accentAlt,
  },
  buttonAccent: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  buttonDanger: {
    backgroundColor: colors.danger,
    borderColor: colors.danger,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    color: colors.text,
    fontSize: fontSizes.sm,
    fontWeight: '600',
  },
  buttonTextLight: {
    color: '#FFFFFF',
  },
  chip: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  chipText: {
    color: colors.text,
    fontSize: fontSizes.xs,
    fontWeight: '600',
  },
  textInput: {
    backgroundColor: colors.bgElevated,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.text,
    padding: spacing.md,
    minHeight: 64,
    fontSize: fontSizes.md,
  },
  fontGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  fontChip: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  fontChipActive: {
    borderColor: colors.accent,
    backgroundColor: 'rgba(255, 77, 141, 0.15)',
  },
  fontChipText: {
    color: colors.textDim,
    fontSize: fontSizes.sm,
  },
  fontChipTextActive: {
    color: colors.text,
    fontWeight: '700',
  },
  gradientChip: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  gradientPreview: {
    width: 56,
    height: 36,
    borderRadius: radii.sm,
    overflow: 'hidden',
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: colors.border,
  },
  gradientHalf: {
    flex: 1,
  },
  layerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.bgElevated,
    marginBottom: spacing.xs,
  },
  layerRowActive: {
    borderWidth: 1,
    borderColor: colors.accent,
  },
  layerIcon: {
    fontSize: fontSizes.lg,
  },
  layerName: {
    flex: 1,
    color: colors.text,
    fontSize: fontSizes.md,
  },
  layerMeta: {
    color: colors.textDim,
    fontSize: fontSizes.xs,
  },
});
