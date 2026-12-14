/**
 * Afiş Stüdyosu — uygulama girişi.
 */

import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { EditorScreen } from './src/screens/EditorScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { colors } from './src/theme';

export default function App() {
  const [screen, setScreen] = useState<'home' | 'editor'>('home');

  return (
    <GestureHandlerRootView style={styles.root}>
      <View style={styles.root}>
        {screen === 'home' ? (
          <HomeScreen onOpenEditor={() => setScreen('editor')} />
        ) : (
          <EditorScreen onBack={() => setScreen('home')} />
        )}
        <StatusBar style="light" />
      </View>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
});
