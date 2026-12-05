module.exports = function (api) {
  api.cache(true);
  return {
    presets: ["babel-preset-expo"],
    // Must be listed last in the plugins array — this is reanimated's own
    // documented requirement. reanimated v4's worklets engine lives in the
    // separate react-native-worklets package (a required peer dependency,
    // pinned to the exact version expo-modules-core expects — see the
    // react-native-worklets entry in package.json); this plugin path is
    // just a thin re-export of react-native-worklets/plugin, so it's still
    // the correct thing to register here.
    plugins: ["react-native-reanimated/plugin"],
  };
};
