const appJson = require('./app.json');

module.exports = ({ config }) => {
  const base = { ...(config || {}), ...appJson.expo };
  const plugins = (appJson.expo.plugins || []).filter(plugin =>
    plugin !== '@maplibre/maplibre-react-native' &&
    !(Array.isArray(plugin) && plugin[0] === 'expo-yandex-mapkit')
  );
  const apiKey = process.env.YANDEX_MAPKIT_API_KEY || process.env.EXPO_PUBLIC_YANDEX_MAPKIT_API_KEY;
  plugins.push(['expo-yandex-mapkit', {
    ...(apiKey ? { apiKey } : {}),
    locale: 'ru_RU',
    flavor: 'full',
    version: '4.42.0'
  }]);
  return { ...base, plugins };
};
