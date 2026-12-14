/**
 * Üst çubuk — geri, başlık, geri al / yinele, dışa aktar.
 */

import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { colors, fontSizes, radii, spacing } from '../theme';
import { useEditor } from '../state/store';

export function TopBar({
  onBack,
  onExport,
  exporting,
}: {
  onBack: () => void;
  onExport: () => void;
  exporting: boolean;
}) {
  const doc = useEditor((s) => s.doc);
  const undo = useEditor((s) => s.undo);
  const redo = useEditor((s) => s.redo);
  const canUndo = useEditor((s) => s.past.length > 0);
  const canRedo = useEditor((s) => s.future.length > 0);

  return (
    <View style={styles.bar}>
      <TouchableOpacity style={styles.iconButton} onPress={onBack}>
        <Text style={styles.iconText}>‹</Text>
      </TouchableOpacity>
      <View style={styles.titleBox}>
        <Text style={styles.title}>Afiş Stüdyosu</Text>
        <Text style={styles.subtitle}>
          {doc.width} × {doc.height}
        </Text>
      </View>
      <TouchableOpacity
        style={[styles.iconButton, !canUndo && styles.disabled]}
        onPress={undo}
        disabled={!canUndo}
      >
        <Text style={styles.iconText}>↶</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.iconButton, !canRedo && styles.disabled]}
        onPress={redo}
        disabled={!canRedo}
      >
        <Text style={styles.iconText}>↷</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.exportButton, exporting && styles.disabled]}
        onPress={onExport}
        disabled={exporting}
      >
        <Text style={styles.exportText}>{exporting ? '...' : 'Kaydet'}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    backgroundColor: colors.bg,
  },
  titleBox: {
    flex: 1,
  },
  title: {
    color: colors.text,
    fontSize: fontSizes.lg,
    fontWeight: '800',
  },
  subtitle: {
    color: colors.textDim,
    fontSize: fontSizes.xs,
  },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: radii.md,
    backgroundColor: colors.bgElevated,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  iconText: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '700',
    lineHeight: 26,
  },
  disabled: {
    opacity: 0.4,
  },
  exportButton: {
    height: 42,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.md,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exportText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: fontSizes.md,
  },
});
