/**
 * Dışa aktarma — PNG olarak galeriye kaydetme / paylaşma.
 * Web'de dosya indirme, native'de MediaLibrary ile galeriye kaydetme.
 */

import { File, Paths } from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library';
import { Platform } from 'react-native';

export interface SaveResult {
  ok: boolean;
  message: string;
}

/** Base64 PNG'yi cihaz galerisine kaydeder */
export async function saveBase64PngToGallery(
  base64Png: string,
  filename = `afis-${Date.now()}.png`,
): Promise<SaveResult> {
  if (Platform.OS === 'web') {
    return downloadBase64Web(base64Png, filename);
  }

  try {
    const perm = await MediaLibrary.requestPermissionsAsync();
    if (!perm.granted) {
      return { ok: false, message: 'Galeri izni verilmedi.' };
    }

    const file = new File(Paths.cache, filename);
    try {
      file.create({ overwrite: true });
    } catch {
      // dosya zaten var olabilir
    }
    file.write(base64Png, { encoding: 'base64' });

    await MediaLibrary.saveToLibraryAsync(file.uri);
    return { ok: true, message: 'Afiş galeriye kaydedildi.' };
  } catch (e) {
    return { ok: false, message: `Kaydetme hatası: ${String(e)}` };
  }
}

/** Web tarayıcısında dosya indirme */
function downloadBase64Web(base64Png: string, filename: string): SaveResult {
  try {
    const a = document.createElement('a');
    a.href = `data:image/png;base64,${base64Png}`;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return { ok: true, message: 'Afiş indirildi.' };
  } catch (e) {
    return { ok: false, message: `İndirme hatası: ${String(e)}` };
  }
}
