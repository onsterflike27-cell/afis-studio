# Afiş Stüdyosu 🎨

Stylus destekli afiş tasarım uygulaması — Android APK.

## Özellikler

- **🖌 Stylus Çizim** — Basınç hassasiyetli kalem desteği, değişken kalınlıklı fırça, silgi, katmanlar (React Native Skia + Gesture Handler)
- **🔤 Tipografi** — Playfair Display & Montserrat font aileleri, boyut/harf aralığı/satır yüksekliği, hizalama, kontur ve gölge
- **✦ Görüntü Efektleri** — Parlaklık, kontrast, doygunluk, ton döndürme, bulanıklık, gri tonlama, sepya (GPU hızlandırmalı renk matrisleri)
- **✂ Arka Plan Kaldırma** — Cihaz üzerinde flood-fill & renk anahtarlama, kenar yumuşatma (feather) — internet gerekmez
- **🖼 Fotoğraf** — Galeri/kamera entegrasyonu, görsel katmanları üzerinde serbest dönüşüm (taşı/ölçekle/döndür)
- **⬚ Zeminler** — Düz renk, lineer gradyanlar, arka plan görselleri
- **📥 Dışa Aktarma** — Yüksek çözünürlüklü PNG olarak galeriye kaydetme

## Teknoloji

| Katman | Teknoloji |
|---|---|
| Çerçeve | React Native 0.88 + Expo (TypeScript) |
| Çizim/Render | @shopify/react-native-skia 2.14 |
| Jestler | react-native-gesture-handler + react-native-reanimated 4 |
| Durum | zustand |
| Derleme | EAS Build / Gradle → APK |

## Geliştirme

```bash
npm install
npx expo start          # QR kod ile Expo Go / dev client
npx expo start --web    # tarayıcı önizlemesi
```

## Android APK Üretimi

### Seçenek A — GitHub Actions (hızlı)

Depoyu GitHub'a push edin; `Android APK Build` iş akışı otomatik APK üretir
(Actions sekmesinden indirin). Manuel çalıştırmak için: **Actions → Run workflow**.

### Seçenek B — EAS Build (Expo hesabı)

```bash
npm install -g eas-cli
eas login
eas build -p android --profile preview    # APK
```

### Seçenek C — Yerel Gradle

```bash
npx expo prebuild -p android
cd android && ./gradlew assembleRelease
# APK: android/app/build/outputs/apk/release/app-release.apk
```

## Testler

```bash
npm run test:bg    # arka plan kaldırma algoritması birim testleri
```

## Proje Yapısı

```
src/
  core/           # saf algoritmalar (strokes, backgroundRemoval, effects) + Skia adaptörleri
  state/          # zustand mağazası (geri/alma geçmişi)
  components/     # tuval, paneller, araç çubukları
  screens/        # ana ekran + editör
  fonts.ts        # Google Fonts kaydı
  types.ts        # sahne modeli
```
