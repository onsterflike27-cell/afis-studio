/**
 * Editör ekranı — tuval, araç paleti ve aktif panel.
 */

import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { SkImage } from '@shopify/react-native-skia';

import { ActivePanel } from '../components/panels';
import { EditorCanvas } from '../components/EditorCanvas';
import { ExportSurface } from '../components/ExportSurface';
import { ToolPalette } from '../components/ToolPalette';
import { TopBar } from '../components/TopBar';
import { saveBase64PngToGallery } from '../core/export';
import { encodePng } from '../core/pixels';
import { useEditor } from '../state/store';
import { colors, fontSizes, spacing } from '../theme';

export function EditorScreen({ onBack }: { onBack: () => void }) {
  const tool = useEditor((s) => s.tool);
  const doc = useEditor((s) => s.doc);
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    setTimeout(() => setToast(null), 2600);
  }, []);

  const onSnapshot = useCallback(
    async (image: SkImage) => {
      const base64 = encodePng(image);
      setExporting(false);
      if (!base64) {
        showToast('PNG oluşturulamadı.');
        return;
      }
      const result = await saveBase64PngToGallery(base64);
      showToast(result.message);
    },
    [showToast],
  );

  const onExportError = useCallback(
    (message: string) => {
      setExporting(false);
      showToast(message);
    },
    [showToast],
  );

  return (
    <View style={styles.root}>
      <TopBar
        onBack={onBack}
        onExport={() => setExporting(true)}
        exporting={exporting}
      />
      <View style={styles.canvasArea}>
        <EditorCanvas />
      </View>
      <ToolPalette />
      <ActivePanel tool={tool} />
      {exporting && (
        <ExportSurface doc={doc} onSnapshot={onSnapshot} onError={onExportError} />
      )}
      {toast && (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  canvasArea: {
    flex: 1,
  },
  toast: {
    position: 'absolute',
    bottom: 120,
    alignSelf: 'center',
    backgroundColor: colors.bgElevated,
    borderRadius: 12,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  toastText: {
    color: colors.text,
    fontSize: fontSizes.md,
    fontWeight: '600',
  },
});
