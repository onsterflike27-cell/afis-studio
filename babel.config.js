module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    // Reanimated 4 — iş parçacığı (worklet) dönüşümü
    plugins: ['react-native-worklets/plugin'],
  };
};
