import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const app = readFileSync(new URL('../src/LadyGoApp.js', import.meta.url), 'utf8');
const config = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8'));
const packageJson = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const workflow = readFileSync(new URL('../.github/workflows/android-apk.yml', import.meta.url), 'utf8');
assert.ok(workflow.includes('runs-on: ubuntu-24.04'), 'APK workflow uses the stable Ubuntu 24.04 runner');
assert.ok(workflow.includes('reactivecircus/android-emulator-runner@v2'), 'APK release build tests installation on an Android emulator');

const tariffBlock = app.match(/const TARIFFS\s*=\s*\[([\s\S]*?)\];/);
assert.ok(tariffBlock, 'Tariff catalogue exists');
const tariffIds = [...tariffBlock[1].matchAll(/id:\s*'([^']+)'/g)].map(x => x[1]);
assert.deepEqual(tariffIds, ['economy', 'comfort', 'comfort_plus'], 'Only the three agreed LadyGo tariffs are exposed');

assert.equal(config.expo.android.package, 'com.ladygo.app', 'Android application id is preserved');
assert.equal(config.expo.version, '1.6.7.1', 'Requested app version is set');
assert.equal(config.expo.android.versionCode, 78, 'Android versionCode increases for a valid update');
assert.equal(packageJson.version, '1.6.7.1', 'Package and app versions match');
assert.ok(workflow.includes('arm64-v8a,x86_64'), 'APK includes both supported 64-bit Android ABIs');
assert.ok(!workflow.includes('armeabi-v7a') && !workflow.includes("native-code:.*'x86'"), 'APK does not bundle unneeded 32-bit Android ABIs');
assert.ok(['enableV2Signing','enableV3Signing'].every(flag => workflow.includes(flag)) && workflow.includes('scheme + " = true'), 'Release APK uses valid Android Gradle Plugin signing properties for v2/v3');
assert.ok(!workflow.includes('v3SigningEnabled true') && !workflow.includes('v4SigningEnabled true'), 'Release Gradle script avoids unsupported v3/v4 signing DSL methods');
assert.ok(workflow.includes('Verified using v2 scheme (APK Signature Scheme v2): true') && workflow.includes('Verified using v3 scheme (APK Signature Scheme v3): true'), 'Release APK signature schemes required by supported Android versions are checked before publication');
assert.ok(workflow.includes('APK="${{ github.workspace }}/android/app/build/outputs/apk/release/LadyGo.${{ steps.app_version.outputs.version }}.apk"'), 'Android emulator test uses the GitHub workspace APK path');
assert.ok(workflow.includes('Defer public release until compatibility workflow passes') && !workflow.includes('uses: softprops/action-gh-release@v2'), 'Primary build does not publish before compatibility checks');
assert.ok(workflow.includes('Apply explicit Android APK v2/v3 signing') && workflow.includes('--v1-signing-enabled false') && workflow.includes('--v2-signing-enabled true') && workflow.includes('--v3-signing-enabled true') && workflow.includes('--v4-signing-enabled false'), 'Standalone APK is explicitly re-signed and verified with Android v2/v3 schemes');
assert.ok(workflow.includes('Configure Supabase public build variables'), 'Build loads Supabase public URL/key from secrets or .env');
assert.ok(workflow.includes('echo "::error::Signing certificate changed') && workflow.includes('exit 1'), 'A changed signing key blocks publishing an incompatible update');
const imagePickerPlugin = config.expo.plugins.find(item => Array.isArray(item) && item[0] === 'expo-image-picker');
assert.ok(typeof imagePickerPlugin?.[1]?.cameraPermission === 'string', 'Camera permission is enabled for driver and vehicle photos');
assert.ok(app.includes('ImagePicker.launchCameraAsync'), 'Driver application photos use the native camera picker');
const phoneFormatterStart = app.indexOf('function formatRussianPhone(value) {');
const phoneFormatterEnd = app.indexOf('\n}\n\nfunction normalizeRussianPlate', phoneFormatterStart);
const phoneFormatterSource = phoneFormatterStart >= 0 && phoneFormatterEnd > phoneFormatterStart
  ? app.slice(phoneFormatterStart, phoneFormatterEnd + 2)
  : '';
assert.ok(phoneFormatterSource, 'Russian phone formatter exists');
const formatRussianPhone = runInNewContext('(' + phoneFormatterSource + ')');
assert.equal(formatRussianPhone('7'), '+7', 'Typing 7 preserves the Russian country prefix');
assert.equal(formatRussianPhone('8'), '+7', 'Typing 8 converts the domestic prefix to +7');
assert.equal(formatRussianPhone('79991112233'), '+7-(999)-111-22-33', 'Full Russian mobile number is formatted correctly');
assert.equal(formatRussianPhone('9991112233'), '+7-(999)-111-22-33', 'Ten-digit local number receives the +7 prefix');

const plateFormatterStart = app.indexOf('function normalizeRussianPlate(value) {');
const plateFormatterEnd = app.indexOf('\n}\n\nfunction Field', plateFormatterStart);
const plateFormatterSource = plateFormatterStart >= 0 && plateFormatterEnd > plateFormatterStart
  ? app.slice(plateFormatterStart, plateFormatterEnd + 2)
  : '';
assert.ok(plateFormatterSource, 'Russian vehicle plate normalizer exists');
const normalizeRussianPlate = runInNewContext('(' + plateFormatterSource + ')');
assert.equal(normalizeRussianPlate('А123ВС 26'), 'A123BC26', 'Cyrillic lookalike plate letters are converted to Latin');
assert.equal(normalizeRussianPlate('a123bc12'), 'A123BC12', 'Vehicle plate is normalized to the requested Latin format');
assert.equal(normalizeRussianPlate('A123BC1234'), 'A123BC123', 'Vehicle plate input is capped at nine characters');
assert.ok(app.includes('vehicle_plate: normalizeRussianPlate(data?.vehicle_plate || \'\')'), 'Existing driver plate data is normalized when loaded');

assert.ok(app.includes("action: 'quote'") && app.includes("action: 'create_order'"), 'Quotes and order creation go through pricing-service');
assert.ok(app.includes("from('notifications')") && app.includes("read_at"), 'Notification inbox loads and marks notifications read');
assert.ok(app.includes('findAddresses(query, pickup)'), 'Address search uses the current pickup as its geographic reference');
assert.ok(app.includes("const [pickupText, setPickupText] = useState('')"), 'Pickup field does not default to the misleading My Location label');
assert.ok(app.includes('Location.reverseGeocodeAsync(point)'), 'Pickup GPS coordinates are reverse-geocoded natively');
assert.ok(app.includes('photon.komoot.io/reverse') && app.includes('nominatim.openstreetmap.org/reverse'), 'Pickup address has two independent network geocoding fallbacks');
assert.ok(app.includes('resolvedAddress = coordinateFallback(point)'), 'Pickup displays coordinates rather than a false My Location label when no address is returned');
assert.ok(app.includes("setOfferSecondsLeft(30)") && app.includes("useState(30)"), 'Driver offer timer defaults to 30 seconds');
assert.ok(app.includes('handledOfferId'), 'Duplicate incoming offers are guarded');
assert.ok(app.includes('markAllNotificationsRead'), 'Bulk notification read action exists');
assert.ok(!app.includes("onPress={() => Alert.alert('Уведомления', 'Новых уведомлений пока нет.')"), 'Notification button is not a placeholder');
assert.ok(!app.includes('order.price_rub||order.estimated_price_rub||0'), 'Driver order cards do not expose fare values');
assert.ok(packageJson.scripts?.['test:smoke'], 'Smoke test script is registered');
assert.equal(packageJson.dependencies?.['expo-system-ui'], '~55.0.22', 'Expo system UI module matches SDK 55');
assert.ok(!app.includes("supabase.rpc('ladygo_dispatch_next_driver'"), 'Client does not invoke the server-only dispatch RPC');
assert.ok(app.includes('setQuoteError(translateError(error))') && app.includes('Повторить расчёт'), 'Quote failures are visible and retryable');
assert.ok(app.includes('return raw.length > 220'), 'Unknown server errors are not mislabeled as network failures');
const shiftCleanup = app.slice(app.indexOf("if (profile?.role !== 'driver' || !session?.user?.id || !driverOnline || !supabase) return;"), app.indexOf("  }, [profile?.role, session?.user?.id, driverOnline]);"));
assert.ok(shiftCleanup.includes('Promise.resolve().then(() => supabase.rpc('), 'Driver shift cleanup wraps Supabase RPC in a native Promise');
assert.ok(!shiftCleanup.includes("supabase.rpc('ladygo_driver_heartbeat', {\n        p_is_online: false, p_latitude: null, p_longitude: null, p_heading: null\n      }).catch"), 'Driver shift cleanup does not call catch directly on the PostgREST builder');
assert.ok(app.includes("useAudioPlayer(require('../assets/sounds/driver_order.wav'))"), 'Incoming driver offers use the bundled audio player');

console.log('LadyGo static smoke checks: PASS');
console.log('Checked: 64-bit-only APK targets, tariff catalogue, package id, quote/order flow, notification inbox, live address bias, server-owned dispatch, 30-second offer timer/duplicate guard, Russian plate normalization, driver fare privacy.');

assert.match(app, /useAudioPlayer\(require\('\.\.\/assets\/sounds\/driver_order\.wav'\)\)/, 'Driver offer uses bundled audio player');
assert.match(app, /offerAudioPlayer\.loop = true/, 'Driver offer tone loops continuously');
assert.match(app, /offerAudioPlayer\.volume = 1\.0/, 'Driver offer tone uses maximum app playback volume');
assert.match(app, /offerAudioPlayer\.pause\(\)/, 'Driver offer tone stops when offer ends');
