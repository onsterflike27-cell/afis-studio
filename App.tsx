/**
 * Afiş Stüdyosu — uygulama girişi.
 * Yakalanmamış JS hataları uygulamayı kapatmaz; ekranda hata kartı
 * gösterilir (kullanıcı ekran görüntüsü alıp gönderebilir).
 */

import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import { ErrorUtils, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { EditorScreen } from './src/screens/EditorScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { colors, fontSizes, spacing } from './src/theme';

// ——— Global hata yakalama ———

interface CaughtError {
  message: string;
  stack?: string;
}

type ErrorListener = (e: CaughtError) => void;
const errorListeners = new Set<ErrorListener>();

function reportError(error: unknown) {
  const caught: CaughtError = {
    message: error instanceof Error ? `${error.name}: ${error.message}` : String(error),
    stack: error instanceof Error ? error.stack : undefined,
  };
  console.warn('[yakalanan hata]', caught.message, caught.stack ?? '');
  for (const l of errorListeners) l(caught);
}

// RN global hata zinciri (release'te uygulamayı kapatmak yerine raporla)
const previousHandler = ErrorUtils.getGlobalHandler();
ErrorUtils.setGlobalHandler((error, isFatal) => {
  reportError(error);
  if (!isFatal && typeof previousHandler === 'function') {
    // fatal olmayanlarda önceki zinciri çağırma — sessizce yutuyoruz
  }
});

// Promise reddi (async hatalar) — destekleyen motorlarda yakalanır
const globalScope = globalThis as unknown as {
  onunhandledrejection?: (e: { reason?: unknown }) => void;
};
globalScope.onunhandledrejection = (e) => reportError(e?.reason ?? 'Bilinmeyen promise reddi');

// ——— Sınıf tabanlı hata sınırı ———

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: CaughtError | null }
> {
  state: { error: CaughtError | null } = { error: null };

  constructor(props: { children: React.ReactNode }) {
    super(props);
    errorListeners.add((e) => this.setState({ error: e }));
  }

  static getDerivedStateFromError(error: unknown): { error: CaughtError } {
    return {
      error: {
        message: error instanceof Error ? `${error.name}: ${error.message}` : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      },
    };
  }

  componentDidCatch(error: unknown) {
    reportError(error);
  }

  render() {
    if (this.state.error) {
      return (
        <View style={errorStyles.root}>
          <Text style={errorStyles.title}>Bir hata oluştu</Text>
          <Text style={errorStyles.message}>{this.state.error.message}</Text>
          <Text style={errorStyles.stack} numberOfLines={12}>
            {this.state.error.stack ?? ''}
          </Text>
          <TouchableOpacity
            style={errorStyles.button}
            onPress={() => this.setState({ error: null })}
          >
            <Text style={errorStyles.buttonText}>Devam Et</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}

// ——— Uygulama ———

export default function App() {
  const [screen, setScreen] = useState<'home' | 'editor'>('home');

  return (
    <GestureHandlerRootView style={styles.root}>
      <ErrorBoundary>
        <View style={styles.root}>
          {screen === 'home' ? (
            <HomeScreen onOpenEditor={() => setScreen('editor')} />
          ) : (
            <EditorScreen onBack={() => setScreen('home')} />
          )}
          <StatusBar style="light" />
        </View>
      </ErrorBoundary>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
});

const errorStyles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
    padding: spacing.xl,
    justifyContent: 'center',
  },
  title: {
    color: '#FF6B6B',
    fontSize: fontSizes.xl,
    fontWeight: '700',
    marginBottom: spacing.md,
  },
  message: {
    color: colors.text,
    fontSize: fontSizes.md,
    marginBottom: spacing.md,
  },
  stack: {
    color: colors.textDim,
    fontSize: fontSizes.xs,
    marginBottom: spacing.xl,
  },
  button: {
    alignSelf: 'flex-start',
    backgroundColor: colors.accent,
    borderRadius: 12,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  buttonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: fontSizes.md,
  },
});
