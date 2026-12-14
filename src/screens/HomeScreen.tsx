/**
 * Ana ekran — poster boyutu seçimi ve yeni proje oluşturma.
 */

import React from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';

import { CANVAS_PRESETS, useEditor } from '../state/store';
import { colors, fontSizes, radii, spacing } from '../theme';

export function HomeScreen({ onOpenEditor }: { onOpenEditor: () => void }) {
  const newDoc = useEditor((s) => s.newDoc);
  const addImageLayer = useEditor((s) => s.addImageLayer);

  const start = (width: number, height: number) => {
    newDoc(width, height);
    onOpenEditor();
  };

  const startWithPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 1,
    });
    if (result.canceled || result.assets.length === 0) return;
    const asset = result.assets[0];
    newDoc(1080, 1350);
    addImageLayer({
      sourceUri: asset.uri,
      processedBase64: null,
      width: asset.width ?? 1000,
      height: asset.height ?? 1000,
    });
    onOpenEditor();
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <Image source={require('../../assets/icon.png')} style={styles.logo} />
        <Text style={styles.appName}>Afiş Stüdyosu</Text>
        <Text style={styles.tagline}>
          Stylus ile çizin, tipografiyi tasarlayın, efektlerle tamamlayın.
        </Text>
      </View>

      <Text style={styles.sectionTitle}>Yeni Afiş Boyutu</Text>
      <View style={styles.grid}>
        {CANVAS_PRESETS.map((p) => (
          <TouchableOpacity
            key={p.name}
            style={styles.card}
            onPress={() => start(p.width, p.height)}
          >
            <View
              style={[
                styles.cardPreview,
                {
                  aspectRatio: p.width / p.height,
                },
              ]}
            />
            <Text style={styles.cardTitle}>{p.name}</Text>
            <Text style={styles.cardMeta}>
              {p.width} × {p.height}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity style={styles.photoButton} onPress={startWithPhoto}>
        <Text style={styles.photoButtonText}>📷 Fotoğrafla Başla</Text>
      </TouchableOpacity>

      <View style={styles.features}>
        {[
          ['🖌', 'Basınç hassasiyetli stylus çizim'],
          ['🔤', 'Zengin tipografi araçları'],
          ['✦', 'Görüntü efektleri ve filtreler'],
          ['✂', 'Tek dokunuşla arka plan kaldırma'],
        ].map(([icon, text]) => (
          <View key={text} style={styles.featureRow}>
            <Text style={styles.featureIcon}>{icon}</Text>
            <Text style={styles.featureText}>{text}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: spacing.xl,
    paddingBottom: spacing.xxl * 2,
  },
  hero: {
    alignItems: 'center',
    marginVertical: spacing.xl,
    gap: spacing.md,
  },
  logo: {
    width: 96,
    height: 96,
    borderRadius: radii.lg,
  },
  appName: {
    color: colors.text,
    fontSize: 32,
    fontWeight: '900',
  },
  tagline: {
    color: colors.textDim,
    fontSize: fontSizes.md,
    textAlign: 'center',
    lineHeight: 22,
    paddingHorizontal: spacing.lg,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: fontSizes.lg,
    fontWeight: '700',
    marginTop: spacing.lg,
    marginBottom: spacing.md,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  card: {
    width: '47%',
    backgroundColor: colors.bgElevated,
    borderRadius: radii.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.xs,
  },
  cardPreview: {
    width: '100%',
    maxHeight: 110,
    backgroundColor: colors.bgPanel,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTitle: {
    color: colors.text,
    fontSize: fontSizes.md,
    fontWeight: '700',
    marginTop: spacing.xs,
  },
  cardMeta: {
    color: colors.textDim,
    fontSize: fontSizes.xs,
  },
  photoButton: {
    marginTop: spacing.xl,
    backgroundColor: colors.accentAlt,
    borderRadius: radii.lg,
    paddingVertical: spacing.lg,
    alignItems: 'center',
  },
  photoButtonText: {
    color: '#FFFFFF',
    fontSize: fontSizes.lg,
    fontWeight: '800',
  },
  features: {
    marginTop: spacing.xxl,
    gap: spacing.md,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  featureIcon: {
    fontSize: fontSizes.xl,
  },
  featureText: {
    color: colors.textDim,
    fontSize: fontSizes.md,
  },
});
