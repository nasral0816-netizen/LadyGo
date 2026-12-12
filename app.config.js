const appJson = require('./app.json');

// Inject the retained Yandex key at build time. Never ship a fabricated,
// stale, or empty MapKit credential in the Android binary.
module.exports = ({ config }) => {
  const apiKey = process.env.YANDEX_MAPKIT_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    throw new Error('YANDEX_MAPKIT_API_KEY is required to build LadyGo with working Yandex maps.');
  }
  const source = config || appJson.expo;
  let found = false;
  const plugins = (source.plugins || []).map(plugin => {
    if (Array.isArray(plugin) && plugin[0] === 'expo-yandex-mapkit') {
      found = true;
      return [plugin[0], { ...(plugin[1] || {}), apiKey: apiKey.trim() }];
    }
    return plugin;
  });
  if (!found) throw new Error('expo-yandex-mapkit config plugin is missing.');
  return { ...source, plugins };
};
