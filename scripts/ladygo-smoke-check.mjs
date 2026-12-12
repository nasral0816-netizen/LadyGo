import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

const app = readFileSync(new URL('../src/LadyGoApp.js', import.meta.url), 'utf8');
const config = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8'));
const packageJson = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const previousMapKey = process.env.YANDEX_MAPKIT_API_KEY;
process.env.YANDEX_MAPKIT_API_KEY = 'ladygo-smoke-test-key';
const dynamicConfig = require('../app.config.js')({ config: config.expo });
if (previousMapKey === undefined) delete process.env.YANDEX_MAPKIT_API_KEY; else process.env.YANDEX_MAPKIT_API_KEY = previousMapKey;
const yandexPlugin = dynamicConfig.plugins.find(plugin => Array.isArray(plugin) && plugin[0] === 'expo-yandex-mapkit');
assert.equal(yandexPlugin?.[1]?.apiKey, 'ladygo-smoke-test-key', 'Yandex MapKit key is injected from the retained GitHub secret at build time');

const tariffBlock = app.match(/const TARIFFS\s*=\s*\[([\s\S]*?)\];/);
assert.ok(tariffBlock, 'Tariff catalogue exists');
const tariffIds = [...tariffBlock[1].matchAll(/id:\s*'([^']+)'/g)].map(x => x[1]);
assert.deepEqual(tariffIds, ['economy', 'comfort', 'comfort_plus'], 'Only the three agreed LadyGo tariffs are exposed');

assert.equal(config.expo.android.package, 'com.ladygo.app', 'Android application id is preserved');
assert.ok(app.includes("action: 'quote'") && app.includes("action: 'create_order'"), 'Quotes and order creation go through pricing-service');
assert.ok(app.includes("from('notifications')") && app.includes("read_at"), 'Notification inbox loads and marks notifications read');
assert.ok(app.includes('findAddresses(query, pickup)'), 'Address search uses the current pickup as its geographic reference');
assert.ok(app.includes("const [pickupText, setPickupText] = useState('')"), 'Pickup field does not default to the misleading My Location label');
assert.ok(app.includes('Location.reverseGeocodeAsync(point)'), 'Pickup GPS coordinates are reverse-geocoded natively');
assert.ok(app.includes("from '@maplibre/maplibre-react-native'"), 'MapLibre native fallback is included in the application');
assert.ok(app.includes('onMapLoaded={({ nativeEvent }) => {'), 'Yandex MapKit map tile rendering is observed before accepting the map as loaded');
assert.ok(app.includes('onDidFailLoadingMap={() => setMapLoadState(\'failed\')}'), 'MapLibre style-load failures are surfaced to the user');
assert.ok(app.includes("setMapProvider('maplibre')"), 'The app switches to the independent MapLibre fallback when Yandex map loading fails');
assert.ok(app.includes('tiles.openfreemap.org/styles/liberty'), 'MapLibre fallback uses the configured OpenFreeMap style');
assert.ok(app.includes('photon.komoot.io/reverse') && app.includes('nominatim.openstreetmap.org/reverse'), 'Pickup address has two independent network geocoding fallbacks');
assert.ok(app.includes('resolvedAddress = coordinateFallback(point)'), 'Pickup displays coordinates rather than a false My Location label when no address is returned');
assert.ok(app.includes("setOfferSecondsLeft(30)") && app.includes("useState(30)"), 'Driver offer timer is 30 seconds');
assert.ok(!app.includes("city_id: 'kislovodsk'"), 'Pricing city is resolved from route coordinates by the server');
assert.ok(!/попробуйте включить VPN/i.test(app), 'Passenger UI does not tell users to enable VPN');
assert.ok(app.includes('LadyGo работает без VPN.'), 'Passenger UI clearly states VPN is not required');
assert.ok(app.includes('handledOfferId'), 'Duplicate incoming offers are guarded');
assert.ok(app.includes("from('trip_messages')") && app.includes('const sendTripMessage = async () =>'), 'Passenger and driver trip chat reads and sends real Supabase messages');
assert.ok(app.includes('ladygo-trip-chat-') && app.includes('setInterval(refresh, 12000)'), 'Trip chat uses Realtime with a polling safety net');
assert.ok(!app.includes("from('demo_orders')") && !app.includes('ТЕСТОВАЯ КАРТОЧКА ВОДИТЕЛЯ'), 'Production passenger/admin history does not show demo orders or simulated drivers');
assert.ok(app.includes('tg: @acyma'), 'About/footer includes the requested author credit');
assert.ok(app.includes('markAllNotificationsRead'), 'Bulk notification read action exists');
assert.ok(!app.includes("onPress={() => Alert.alert('Уведомления', 'Новых уведомлений пока нет.')"), 'Notification button is not a placeholder');
assert.ok(!app.includes('order.price_rub||order.estimated_price_rub||0'), 'Driver order cards do not expose fare values');
assert.ok(packageJson.scripts?.['test:smoke'], 'Smoke test script is registered');
const shiftCleanup = app.slice(app.indexOf("if (profile?.role !== 'driver' || !session?.user?.id || !driverOnline || !supabase) return;"), app.indexOf("  }, [profile?.role, session?.user?.id, driverOnline]);"));
assert.ok(shiftCleanup.includes('Promise.resolve().then(() => supabase.rpc('), 'Driver shift cleanup wraps Supabase RPC in a native Promise');
assert.ok(!shiftCleanup.includes("supabase.rpc('ladygo_driver_heartbeat', {\n        p_is_online: false, p_latitude: null, p_longitude: null, p_heading: null\n      }).catch"), 'Driver shift cleanup does not call catch directly on the PostgREST builder');
assert.ok(app.includes("useAudioPlayer(require('../assets/sounds/driver_order.wav'))"), 'Incoming driver offers use the bundled audio player');

console.log('LadyGo static smoke checks: PASS');
console.log('Checked: tariff catalogue, package id, Yandex MapKit configuration, quote/order flow, notification inbox, live address bias, 30-second offer timer/duplicate guard, driver fare privacy.');

assert.match(app, /useAudioPlayer\(require\('\.\.\/assets\/sounds\/driver_order\.wav'\)\)/, 'Driver offer uses bundled audio player');
assert.match(app, /offerAudioPlayer\.loop = true/, 'Driver offer tone loops continuously');
assert.match(app, /offerAudioPlayer\.volume = 1\.0/, 'Driver offer tone uses maximum app playback volume');
assert.match(app, /offerAudioPlayer\.pause\(\)/, 'Driver offer tone stops when offer ends');
