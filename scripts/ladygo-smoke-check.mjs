import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../src/LadyGoApp.js', import.meta.url), 'utf8');
const config = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8'));
const packageJson = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

const tariffBlock = app.match(/const TARIFFS\s*=\s*\[([\s\S]*?)\];/);
assert.ok(tariffBlock, 'Tariff catalogue exists');
const tariffIds = [...tariffBlock[1].matchAll(/id:\s*'([^']+)'/g)].map(x => x[1]);
assert.deepEqual(tariffIds, ['economy', 'comfort', 'comfort_plus'], 'Only the three agreed LadyGo tariffs are exposed');

assert.equal(config.expo.android.package, 'com.ladygo.app', 'Android application id is preserved');
assert.ok(app.includes("action: 'quote'") && app.includes("action: 'create_order'"), 'Quotes and order creation go through pricing-service');
assert.ok(app.includes("from('notifications')") && app.includes("read_at"), 'Notification inbox loads and marks notifications read');
assert.ok(app.includes('findAddresses(query, pickup)'), 'Address search uses the current pickup as its geographic reference');
assert.ok(app.includes("setOfferSecondsLeft(15)") || app.includes("useState(15)"), 'Driver offer timer defaults to 15 seconds');
assert.ok(app.includes('handledOfferId'), 'Duplicate incoming offers are guarded');
assert.ok(app.includes('markAllNotificationsRead'), 'Bulk notification read action exists');
assert.ok(!app.includes("onPress={() => Alert.alert('Уведомления', 'Новых уведомлений пока нет.')"), 'Notification button is not a placeholder');
assert.ok(!app.includes('order.price_rub||order.estimated_price_rub||0'), 'Driver order cards do not expose fare values');
assert.ok(packageJson.scripts?.['test:smoke'], 'Smoke test script is registered');
const shiftCleanup = app.slice(app.indexOf("if (profile?.role !== 'driver' || !session?.user?.id || !driverOnline || !supabase) return;"), app.indexOf("  }, [profile?.role, session?.user?.id, driverOnline]);"));
assert.ok(shiftCleanup.includes('Promise.resolve().then(() => supabase.rpc('), 'Driver shift cleanup wraps Supabase RPC in a native Promise');
assert.ok(!shiftCleanup.includes("supabase.rpc('ladygo_driver_heartbeat', {\n        p_is_online: false, p_latitude: null, p_longitude: null, p_heading: null\n      }).catch"), 'Driver shift cleanup does not call catch directly on the PostgREST builder');
assert.ok(app.includes("sound: 'driver_order.wav'") && app.includes("driver-order-offers-v2") && app.includes('scheduleNotificationAsync'), 'Incoming driver offers trigger the bundled sound');

console.log('LadyGo static smoke checks: PASS');
console.log('Checked: tariff catalogue, package id, quote/order flow, notification inbox, live address bias, offer timer/duplicate guard, driver fare privacy.');

assert.match(appSource, /useAudioPlayer\(require\('\.\.\/assets\/sounds\/driver_order\.wav'\)\)/, 'Driver offer uses bundled audio player');
assert.match(appSource, /offerAudioPlayer\.loop = true/, 'Driver offer tone loops continuously');
assert.match(appSource, /offerAudioPlayer\.volume = 1\.0/, 'Driver offer tone uses maximum app playback volume');
assert.match(appSource, /offerAudioPlayer\.pause\(\)/, 'Driver offer tone stops when offer ends');
