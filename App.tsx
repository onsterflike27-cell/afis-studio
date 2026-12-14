/**
 * Afiş Stüdyosu — uygulama girişi.
 * Yakalanmamış JS hataları uygulamayı kapatmaz; ekranda hata kartı
 * gösterilir (kullanıcı ekran görüntüsü alıp gönderebilir).
 *
 * GÜVENLİK KURALI: Bu dosyada modül düzeyinde (import anında) hiçbir
 * riskli çağrı yapılmaz — açılış çökmelerini kalıcı olarak önler.
 */

import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { EditorScreen } from './src/screens/EditorScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { colors, fontSizes, spacing } from './src/theme';

// ——— Global hata yakalama (tamamen güvenli) ———

interface CaughtError {
  message: string;
  stack?: string;
}

type ErrorListener = (e: CaughtError) => void;
const errorListeners = new Set<ErrorListener>();

function reportError(error: unknown) {
  try {
    const caught: CaughtError = {
      message: error instanceof Error ? `${error.name}: ${error.message}` : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    };
    console.warn('[yakalanan hata]', caught.message, caught.stack ?? '');
    for (const l of errorListeners) {
      try {
        l(caught);
      } catch {
        // dinleyici hatası yoksayılır
      }
    }
  } catch {
    // raporlama asla çökmez
  }
}

/** RN'in global hata zincirini takar; her adım try/catch içindedir. */
function installGlobalErrorHandlers() {
  try {
    const g = globalThis as unknown as {
      ErrorUtils?: {
        getGlobalHandler?: () => ((e: unknown, isFatal?: boolean) => void) | undefined;
        setGlobalHandler?: (h: (e: unknown, isFatal?: boolean) => void) => void;
      };
    };
    const eu = g.ErrorUtils;
    if (eu && typeof eu.setGlobalHandler === 'function') {
      eu.setGlobalHandler((error: unknown) => {
        reportError(error);
      });
    }
  } catch {
    // sessiz
  }
  try {
    const g = globalThis as unknown as {
      onunhandledrejection?: (e: { reason?: unknown }) => void;
    };
    g.onunhandledrejection = (e) => reportError(e?.reason ?? 'Bilinmeyen promise reddi');
  } catch {
    // sessiz
  }
}

installGlobalErrorHandlers();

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
  const [screen, setScreen] = React.useState<'home' | 'editor'>('home');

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
