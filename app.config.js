const appJson = require('./app.json');

// MapKit's apiKey is a client-side credential. Keep the last known working
// LadyGo MapKit key as the deterministic build-time fallback so removing or
// renaming unrelated GitHub secrets cannot silently produce a blank map.
const PREVIOUS_LADYGO_MAPKIT_KEY = '8db386a3-aa8a-4527-a507-3ad5ab6fd77b';

module.exports = ({ config }) => {
  const source = config || appJson.expo;
  let found = false;
  const plugins = (source.plugins || []).map(plugin => {
    if (Array.isArray(plugin) && plugin[0] === 'expo-yandex-mapkit') {
      found = true;
      return [plugin[0], { ...(plugin[1] || {}), apiKey: PREVIOUS_LADYGO_MAPKIT_KEY }];
    }
    return plugin;
  });
  if (!found) throw new Error('expo-yandex-mapkit config plugin is missing.');
  return { ...source, plugins };
};
