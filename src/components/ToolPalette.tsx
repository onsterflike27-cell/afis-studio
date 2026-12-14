/**
 * Araç paleti — alt araç çubuğu.
 */

import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { colors, fontSizes, radii, spacing } from '../theme';
import { useEditor } from '../state/store';
import type { Tool } from '../types';

const TOOLS: { key: Tool; icon: string; label: string }[] = [
  { key: 'select', icon: '⬚', label: 'Seç' },
  { key: 'draw', icon: '✎', label: 'Çiz' },
  { key: 'erase', icon: '⌫', label: 'Sil' },
  { key: 'text', icon: 'T', label: 'Metin' },
  { key: 'image', icon: '🖼', label: 'Foto' },
  { key: 'effects', icon: '✦', label: 'Efekt' },
  { key: 'background', icon: '◧', label: 'Zemin' },
];

export function ToolPalette() {
  const tool = useEditor((s) => s.tool);
  const setTool = useEditor((s) => s.setTool);

  return (
    <View style={styles.bar}>
      {TOOLS.map((t) => {
        const active = tool === t.key;
        return (
          <TouchableOpacity
            key={t.key}
            style={[styles.tool, active && styles.toolActive]}
            onPress={() => setTool(t.key)}
          >
            <Text style={[styles.icon, active && styles.iconActive]}>{t.icon}</Text>
            <Text style={[styles.label, active && styles.labelActive]}>{t.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: colors.bgElevated,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  tool: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.md,
    minWidth: 48,
    gap: 2,
  },
  toolActive: {
    backgroundColor: 'rgba(255, 77, 141, 0.18)',
  },
  icon: {
    color: colors.textDim,
    fontSize: fontSizes.xl,
    fontWeight: '700',
    lineHeight: 26,
  },
  iconActive: {
    color: colors.accent,
  },
  label: {
    color: colors.textDim,
    fontSize: fontSizes.xs,
  },
  labelActive: {
    color: colors.accent,
    fontWeight: '700',
  },
});
