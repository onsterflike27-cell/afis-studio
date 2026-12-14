/**
 * Font kaydı — Google Fonts paketlerinden Skia font üretimi.
 * Her ağırlık ayrı family anahtarıyla kaydedilir; fontlar bedene göre
 * önbelleklenerek (matchFont) kullanılır.
 */

import { Skia, matchFont, useFonts, type SkFont, type SkTypefaceFontProvider } from '@shopify/react-native-skia';

export interface FontChoice {
  key: string;
  label: string;
  family: string;
}

/** Canvas üzerinde kullanılabilir fontlar */
export const FONT_SOURCES = {
  'Playfair-400': [require('@expo-google-fonts/playfair-display/400Regular/PlayfairDisplay_400Regular.ttf')],
  'Playfair-700': [require('@expo-google-fonts/playfair-display/700Bold/PlayfairDisplay_700Bold.ttf')],
  'Playfair-900': [require('@expo-google-fonts/playfair-display/900Black/PlayfairDisplay_900Black.ttf')],
  'Montserrat-400': [require('@expo-google-fonts/montserrat/400Regular/Montserrat_400Regular.ttf')],
  'Montserrat-600': [require('@expo-google-fonts/montserrat/600SemiBold/Montserrat_600SemiBold.ttf')],
  'Montserrat-800': [require('@expo-google-fonts/montserrat/800ExtraBold/Montserrat_800ExtraBold.ttf')],
} as const;

export type FontKey = keyof typeof FONT_SOURCES;

export const FONT_CHOICES: FontChoice[] = [
  { key: 'Playfair-900', label: 'Playfair Black', family: 'PlayfairDisplay' },
  { key: 'Playfair-700', label: 'Playfair Bold', family: 'PlayfairDisplay' },
  { key: 'Playfair-400', label: 'Playfair Regular', family: 'PlayfairDisplay' },
  { key: 'Montserrat-800', label: 'Montserrat ExtraBold', family: 'Montserrat' },
  { key: 'Montserrat-600', label: 'Montserrat SemiBold', family: 'Montserrat' },
  { key: 'Montserrat-400', label: 'Montserrat Regular', family: 'Montserrat' },
];

/** Tüm fontları yükler; Skia font sağlayıcısını döndürür */
export function usePosterFonts(): SkTypefaceFontProvider | null {
  return useFonts(FONT_SOURCES as unknown as Record<string, number[]>);
}

const fontCache = new Map<string, SkFont>();

/** Bedene göre önbelleklenmiş SkFont üretir */
export function getFont(provider: SkTypefaceFontProvider | null, family: string, size: number): SkFont | null {
  const cacheKey = `${family}@${Math.round(size * 10) / 10}`;
  const cached = fontCache.get(cacheKey);
  if (cached) return cached;
  if (!provider) return null;
  try {
    const font = matchFont(
      {
        fontFamily: family,
        fontSize: size,
        fontStyle: 'normal',
        fontWeight: 'normal',
      },
      provider,
    );
    if (font) {
      fontCache.set(cacheKey, font);
      return font;
    }
  } catch {
    return null;
  }
  return null;
}

/** Font önbelleğini temizler (testler için) */
export function clearFontCache() {
  fontCache.clear();
}

export { Skia };
