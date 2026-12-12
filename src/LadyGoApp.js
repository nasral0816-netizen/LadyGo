import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, Animated, BackHandler, Dimensions, Keyboard, Linking, Platform, SafeAreaView, ScrollView, PanResponder, Vibration,
  StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View, Image
} from 'react-native';
import { YandexMapView, Marker, Polyline, geocodeAddress, findDrivingRoutes } from 'expo-yandex-mapkit';
import { Map as MapLibreMap, Camera as MapLibreCamera, Marker as MapLibreMarker, GeoJSONSource as MapLibreGeoJSONSource, Layer as MapLibreLayer } from '@maplibre/maplibre-react-native';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import * as TaskManager from 'expo-task-manager';
import Constants from 'expo-constants';
import { useAudioPlayer } from 'expo-audio';
import { supabase } from './supabase';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true
  })
});


function LineIcon({ name, size = 24, color = '#176344' }) {
  const scale = size / 24;
  const box = { width: size, height: size, alignItems: 'center', justifyContent: 'center' };
  const stroke = { borderColor: color, borderWidth: Math.max(1.4, 1.8 * scale) };
  const shape = (width, height, extra = {}) => ({ width: width * scale, height: height * scale, ...stroke, ...extra });
  const dot = (diameter, extra = {}) => ({ width: diameter * scale, height: diameter * scale, borderRadius: diameter * scale, ...stroke, ...extra });
  const fill = { backgroundColor: color };
  if (name === 'bell') return <View style={box}><View style={shape(15, 15, { borderTopLeftRadius: 9 * scale, borderTopRightRadius: 9 * scale, borderBottomLeftRadius: 4 * scale, borderBottomRightRadius: 4 * scale, borderBottomWidth: 0, marginTop: 1 * scale })}/><View style={{ width: 19 * scale, height: 2 * scale, backgroundColor: color, marginTop: -1 * scale, borderRadius: 2 }}/><View style={{ width: 5 * scale, height: 3 * scale, backgroundColor: color, borderRadius: 3, marginTop: 2 * scale }}/></View>;
  if (name === 'user') return <View style={box}><View style={dot(8, { marginBottom: 2 * scale })}/><View style={shape(17, 9, { borderTopLeftRadius: 10 * scale, borderTopRightRadius: 10 * scale, borderBottomWidth: 0, marginTop: 1 * scale })}/></View>;
  if (name === 'car') return <View style={box}><View style={shape(17, 8, { borderTopLeftRadius: 7 * scale, borderTopRightRadius: 7 * scale, borderBottomWidth: 0, marginBottom: -1 * scale })}/><View style={shape(21, 8, { borderRadius: 4 * scale })}/><View style={{ flexDirection: 'row', width: 17 * scale, justifyContent: 'space-between', marginTop: -2 * scale }}><View style={{ width: 4 * scale, height: 4 * scale, borderRadius: 3, backgroundColor: color }}/><View style={{ width: 4 * scale, height: 4 * scale, borderRadius: 3, backgroundColor: color }}/></View></View>;
  if (name === 'child') return <View style={box}><View style={dot(12, { marginBottom: 1 * scale })}/><View style={shape(13, 7, { borderTopLeftRadius: 8 * scale, borderTopRightRadius: 8 * scale, borderBottomWidth: 0 })}/></View>;
  if (name === 'parcel') return <View style={box}><View style={shape(17, 17, { borderRadius: 2 * scale })}/><View style={{ position: 'absolute', width: 11 * scale, height: 1.5 * scale, backgroundColor: color, top: 5 * scale, transform: [{ rotate: '25deg' }] }}/><View style={{ position: 'absolute', width: 1.5 * scale, height: 9 * scale, backgroundColor: color, top: 5 * scale }}/></View>;
  if (name === 'navigation') return <View style={box}><View style={{ width: 0, height: 0, borderLeftWidth: 9 * scale, borderRightWidth: 9 * scale, borderBottomWidth: 21 * scale, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: color, transform: [{ rotate: '38deg' }] }}/><View style={{ position: 'absolute', width: 4 * scale, height: 4 * scale, borderRadius: 3, backgroundColor: '#F6F0E4', top: 10 * scale, left: 10 * scale }}/></View>;
  if (name === 'pin') return <View style={box}><View style={{ width: 15 * scale, height: 15 * scale, borderRadius: 10 * scale, borderWidth: 2 * scale, borderColor: color, alignItems: 'center', justifyContent: 'center', marginTop: -4 * scale }}><View style={{ width: 4 * scale, height: 4 * scale, borderRadius: 3, backgroundColor: color }}/></View><View style={{ width: 9 * scale, height: 9 * scale, borderRightWidth: 2 * scale, borderBottomWidth: 2 * scale, borderColor: color, transform: [{ rotate: '45deg' }], marginTop: -6 * scale }}/></View>;
  if (name === 'chat') return <View style={box}><View style={shape(19, 14, { borderRadius: 6 * scale, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2 * scale })}><View style={dot(2, { backgroundColor: color })}/><View style={dot(2, { backgroundColor: color })}/><View style={dot(2, { backgroundColor: color })}/></View><View style={{ width: 5 * scale, height: 5 * scale, borderLeftWidth: 1.6 * scale, borderBottomWidth: 1.6 * scale, borderColor: color, transform: [{ rotate: '-12deg' }], alignSelf: 'flex-start', marginLeft: 5 * scale, marginTop: -1 * scale }}/></View>;
  if (name === 'cash') return <View style={box}><View style={shape(21, 14, { borderRadius: 2 * scale, alignItems: 'center', justifyContent: 'center' })}><View style={{ width: 6 * scale, height: 6 * scale, borderRadius: 4 * scale, borderWidth: 1.4 * scale, borderColor: color }}/></View><View style={{ position: 'absolute', width: 15 * scale, height: 1.3 * scale, backgroundColor: color, top: 5 * scale }}/></View>;
  if (name === 'female') return <View style={box}><View style={{ width: 13 * scale, height: 13 * scale, borderRadius: 8 * scale, borderWidth: 2 * scale, borderColor: color, marginTop: -4 * scale }}/><View style={{ width: 2 * scale, height: 7 * scale, backgroundColor: color }}/><View style={{ width: 8 * scale, height: 2 * scale, backgroundColor: color, marginTop: -1 * scale }}/></View>;
  if (name === 'support') return <View style={box}><View style={shape(18, 18, { borderRadius: 10 * scale, alignItems: 'center', justifyContent: 'center' })}><View style={{ width: 2 * scale, height: 7 * scale, backgroundColor: color, borderRadius: 2 }}/><View style={{ width: 2 * scale, height: 2 * scale, backgroundColor: color, borderRadius: 2, marginTop: 2 * scale }}/></View></View>;
  if (name === 'gear') return <View style={box}><View style={dot(13, { alignItems: 'center', justifyContent: 'center' })}><View style={dot(5, { borderWidth: 1.4 * scale })}/></View>{[0,45,90,135].map(a=><View key={a} style={{ position: 'absolute', width: 3 * scale, height: 7 * scale, backgroundColor: color, borderRadius: 2, transform: [{ rotate: a + 'deg' }] }}/>)}</View>;
  return <View style={box}><View style={dot(15)}/></View>;
}

function calculatePolylineKm(points) {
  const toRad = value => value * Math.PI / 180;
  let meters = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const lat1 = Number(a.latitude), lon1 = Number(a.longitude);
    const lat2 = Number(b.latitude), lon2 = Number(b.longitude);
    if (![lat1, lon1, lat2, lon2].every(Number.isFinite)) continue;
    const dLat = toRad(lat2 - lat1), dLon = toRad(lon2 - lon1);
    const h = Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    meters += 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  }
  return meters / 1000;
}

function parseRouteMinutes(value, fallbackKm) {
  // Запасная оценка для тестового интерфейса: не допускаем абсурдные
  // значения вроде 1 минуты на сотни километров.
  const fallback = Math.max(1, Math.round((fallbackKm / 45) * 60 + 5));
  let candidate = null;
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    candidate = Math.round(value > 600 ? value / 60 : value);
  } else if (value && typeof value === 'object') {
    const nested = value.minutes ?? value.durationMinutes ?? value.seconds ?? value.durationSeconds ?? value.value ?? value.text;
    if (nested != null && nested !== value) return parseRouteMinutes(nested, fallbackKm);
  } else {
    const text = String(value || '').toLowerCase();
    const hours = Number(text.match(/(\d+)\s*(?:ч|час)/)?.[1] || 0);
    const minutes = Number(text.match(/(\d+)\s*(?:м|мин)/)?.[1] || 0);
    const compact = text.match(/(\d+)\s*h(?:ours?)?\s*(?:(\d+)\s*m)?/);
    if (hours || minutes) candidate = hours * 60 + minutes;
    else if (compact) candidate = Number(compact[1]) * 60 + Number(compact[2] || 0);
  }
  // Время маршрута не может означать среднюю скорость выше 120 км/ч.
  const physicallyPlausibleMinimum = Math.max(1, Math.ceil((fallbackKm / 120) * 60));
  if (!Number.isFinite(candidate) || candidate < physicallyPlausibleMinimum) return fallback;
  return candidate;
}

function decodeBase64Image(base64) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const clean = String(base64 || '').replace(/[^A-Za-z0-9+/]/g, '');
  const output = new Uint8Array(Math.floor(clean.length * 3 / 4));
  let out = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const a = alphabet.indexOf(clean[i]);
    const b = alphabet.indexOf(clean[i + 1]);
    const c = alphabet.indexOf(clean[i + 2]);
    const d = alphabet.indexOf(clean[i + 3]);
    if (a < 0 || b < 0) break;
    output[out++] = (a << 2) | (b >> 4);
    if (c >= 0) output[out++] = ((b & 15) << 4) | (c >> 2);
    if (d >= 0) output[out++] = ((c & 3) << 6) | d;
  }
  return output.slice(0, out);
}


const LADYGO_DRIVER_LOCATION_TASK = 'LADYGO_DRIVER_LOCATION';

TaskManager.defineTask(LADYGO_DRIVER_LOCATION_TASK, async ({ data, error }) => {
  if (error || !supabase) return;
  const locations = data?.locations || [];
  const latest = locations[locations.length - 1];
  if (!latest?.coords) return;
  try {
    const { data: authData } = await supabase.auth.getSession();
    if (!authData?.session?.user?.id) return;
    await supabase.rpc('ladygo_driver_heartbeat', {
      p_is_online: true,
      p_latitude: latest.coords.latitude,
      p_longitude: latest.coords.longitude,
      p_heading: latest.coords.heading
    });
  } catch (taskError) {
    console.warn('LadyGo background GPS update failed:', taskError?.message);
  }
});

const P = {
  green: '#176344', gold: '#C79A38', pale: '#F6F0E4', ink: '#1F2923',
  muted: '#756F63', line: '#E8DEC9', white: '#FFFCF6',
  map: 'https://tiles.openfreemap.org/styles/liberty'
};
const TARIFFS = [
  // Сохраняем тарифные ID для совместимости с действующим сервисом расчёта цены.
  { id: 'economy', name: 'Женский', sub: 'Поездки для женщин', icon: 'female' },
  { id: 'comfort', name: 'Детский', sub: 'Поездки с детьми', icon: 'child' },
  { id: 'comfort_plus', name: 'Доставка', sub: 'Доставка вещей и заказов', icon: 'parcel' }
];
const STATUS = { draft: 'Маршрут сохранён', saved: 'Тестовая заявка сохранена', new: 'Ищем водителя', accepted: 'Назначен', arrived: 'На месте', in_progress: 'В пути', completed: 'Завершена', cancelled: 'Отменена', declined: 'Отклонена' };
const TRIP_PROGRESS = [
  { status: 'new', label: 'Поиск водителя' },
  { status: 'accepted', label: 'Водитель назначен' },
  { status: 'arrived', label: 'Водитель на месте' },
  { status: 'in_progress', label: 'Поездка началась' }
];
const fmt = n => Number(n || 0).toLocaleString('ru-RU') + ' руб.';

const translateError = error => {
  const raw = String(error?.message || error || '').trim();
  const message = raw.toLowerCase();
  if (!raw) return 'Произошла ошибка. Попробуй ещё раз.';
  if (/invalid login credentials|invalid email or password/.test(message)) return 'Неверный номер телефона/email или пароль.';
  if (/email not confirmed/.test(message)) return 'Подтверди адрес электронной почты по ссылке в письме.';
  if (/user already registered|already been registered/.test(message)) return 'Этот адрес электронной почты уже зарегистрирован. Войди в аккаунт.';
  if (/password.*(at least|minimum)|weak password/.test(message)) return 'Пароль слишком простой или короткий. Придумай другой пароль.';
  if (/email rate limit exceeded|rate limit/.test(message)) return 'Слишком много запросов. Подожди немного и попробуй снова.';
  if (/network request failed|failed to fetch|fetch failed|networkerror|timeout|timed out/.test(message)) return 'Не удалось подключиться к серверу. Проверь интернет и попробуй ещё раз.';
  if (/duplicate key|unique constraint|orders_one_active_per_passenger_idx/.test(message)) return 'У тебя уже есть активный заказ. Открой раздел «Мои поездки».';
  if (/permission denied|not allowed|unauthorized|forbidden|jwt/.test(message)) return 'Недостаточно прав для этого действия. Перезайди в аккаунт и попробуй снова.';
  if (/function .* not found|could not find the function|schema cache/.test(message)) return 'Функция временно недоступна. Обнови приложение или попробуй позже.';
  if (/row-level security|violates row-level security/.test(message)) return 'Действие не разрешено для этого аккаунта.';
  if (/поездка уже завершена|заказ не найден|нет прав на отмену|отменить поездку может только пассажир|недопустимое изменение заказа/.test(message)) return raw;
  if (/маршрут не найден/.test(message)) return 'Не удалось построить маршрут. Проверь выбранные адреса.';
  return 'Не удалось выполнить действие. Проверь подключение к интернету и попробуй ещё раз.';
};

async function findAddresses(q, userPosition = null) {
  const clean = String(q || '').replace(/\s+/g, ' ').trim();
  if (clean.length < 2) return [];
  const origin = userPosition || { latitude: 43.9052, longitude: 42.7168 };
  const originLat = Number(origin.latitude);
  const originLon = Number(origin.longitude);
  const explicitTargetCity = /кисловодск|пятигорск|ессентуки|железноводск|минеральн(?:ые|ых) воды|ставрополь/i.test(clean);
  const distanceKm = (latitude, longitude) => {
    const rad = value => value * Math.PI / 180;
    const dLat = rad(latitude - originLat);
    const dLon = rad(longitude - originLon);
    const h = Math.sin(dLat / 2) ** 2
      + Math.cos(rad(originLat)) * Math.cos(rad(latitude)) * Math.sin(dLon / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  };
  const keepLocal = point => {
    const distance = distanceKm(point.latitude, point.longitude);
    return explicitTargetCity || !Number.isFinite(distance) || distance <= 350;
  };

  let yandexResults = [];
  let yandexTimer;
  try {
    const timeout = new Promise((_, reject) => {
      yandexTimer = setTimeout(() => reject(new Error('Yandex geocoder timeout')), 6500);
    });
    const results = await Promise.race([
      geocodeAddress(clean, {
        userPosition: origin,
        resultPageSize: 12
      }),
      timeout
    ]);
    yandexResults = (results || []).filter(item => item.point &&
      Number.isFinite(Number(item.point.latitude)) &&
      Number.isFinite(Number(item.point.longitude))
    ).map((item, index) => ({
      id: String(item.name || clean) + ':' + index + ':' + item.point.latitude + ':' + item.point.longitude,
      label: item.formattedAddress || item.name || clean,
      detail: item.description || 'Яндекс Карты',
      latitude: Number(item.point.latitude),
      longitude: Number(item.point.longitude)
    })).filter(keepLocal)
      .sort((a, b) => distanceKm(a.latitude, a.longitude) - distanceKm(b.latitude, b.longitude));
  } catch (error) {
    console.warn('LadyGo Yandex address search failed:', error?.message || error);
  } finally {
    if (yandexTimer) clearTimeout(yandexTimer);
  }
  if (yandexResults.length) return yandexResults.slice(0, 12);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6500);
  try {
    const url = 'https://photon.komoot.io/api/?q=' + encodeURIComponent(clean)
      + '&lat=' + encodeURIComponent(originLat)
      + '&lon=' + encodeURIComponent(originLon)
      + '&limit=12&lang=ru';
    const response = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal
    });
    if (!response.ok) throw new Error('Photon HTTP ' + response.status);
    const payload = await response.json();
    const features = Array.isArray(payload?.features) ? payload.features : [];
    return features.map((feature, index) => {
      const coordinates = feature?.geometry?.coordinates || [];
      const properties = feature?.properties || {};
      const longitude = Number(coordinates[0]);
      const latitude = Number(coordinates[1]);
      const unique = values => [...new Set(values.map(value => String(value || '').trim()).filter(Boolean))];
      const addressParts = unique([properties.name, properties.street, properties.housenumber]);
      const detailParts = unique([properties.city, properties.state, properties.country]);
      return {
        id: 'photon:' + String(properties.osm_type || 'place') + ':' + String(properties.osm_id || index) + ':' + index,
        label: addressParts.join(', ') || properties.name || clean,
        detail: detailParts.join(', ') || 'Резервный поиск адресов',
        latitude,
        longitude
      };
    }).filter(item => Number.isFinite(item.latitude) && Number.isFinite(item.longitude)
      && Math.abs(item.latitude) <= 90 && Math.abs(item.longitude) <= 180
      && item.label && keepLocal(item))
      .sort((a, b) => distanceKm(a.latitude, a.longitude) - distanceKm(b.latitude, b.longitude))
      .slice(0, 12);
  } catch (error) {
    console.warn('LadyGo Photon address fallback failed:', error?.message || error);
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

function MapPanel({ pickup, destination, route, onLocate, onPickDestination, pickingDestination, driverLocation, mapHeight, allowPickDestination = true }) {
  const cameraRef = useRef(null);
  const fallbackCameraRef = useRef(null);
  const [zoom, setZoom] = useState(16);
  const [is3D, setIs3D] = useState(false);
  const [cameraPosition, setCameraPosition] = useState({
    latitude: 43.9052, longitude: 42.7168, zoom: 16, tilt: 0
  });
  const [mapProvider, setMapProvider] = useState('yandex');
  const [mapLoadState, setMapLoadState] = useState('loading');
  const [mapAttempt, setMapAttempt] = useState(0);

  useEffect(() => {
    const target = driverLocation || pickup || destination;
    if (target) {
      setCameraPosition(current => ({
        ...current,
        latitude: Number(target.latitude),
        longitude: Number(target.longitude),
        zoom: Math.max(current.zoom || 0, 16),
        tilt: is3D ? 45 : 0
      }));
    }
  }, [pickup?.latitude, pickup?.longitude, destination?.latitude, destination?.longitude,
      driverLocation?.latitude, driverLocation?.longitude, is3D]);

  useEffect(() => {
    if (mapProvider !== 'maplibre') return;
    fallbackCameraRef.current?.easeTo({
      center: [cameraPosition.longitude, cameraPosition.latitude],
      zoom: cameraPosition.zoom,
      pitch: cameraPosition.tilt,
      duration: 350
    });
  }, [mapProvider, cameraPosition.latitude, cameraPosition.longitude, cameraPosition.zoom, cameraPosition.tilt]);

  useEffect(() => {
    if (mapLoadState === 'loaded' || mapLoadState === 'failed') return;
    const timeoutMs = mapProvider === 'yandex' ? 14000 : 18000;
    const timeout = setTimeout(() => {
      if (mapProvider === 'yandex') {
        console.warn('LadyGo Yandex MapKit did not finish loading; switching to MapLibre fallback.');
        setMapProvider('maplibre');
        setMapLoadState('loading');
      } else {
        console.warn('LadyGo MapLibre fallback did not finish rendering.');
        setMapLoadState('failed');
      }
    }, timeoutMs);
    return () => clearTimeout(timeout);
  }, [mapProvider, mapLoadState, mapAttempt]);

  const retryMap = () => {
    setMapLoadState('loading');
    setMapProvider('yandex');
    setMapAttempt(value => value + 1);
  };

  const handleLocate = async () => {
    const point = await onLocate?.();
    if (point?.latitude != null && point?.longitude != null) {
      setCameraPosition(current => ({
        ...current, latitude: Number(point.latitude), longitude: Number(point.longitude),
        zoom: 17, tilt: is3D ? 45 : 0
      }));
    }
  };

  const handleFallbackMapPress = event => {
    if (!allowPickDestination || !pickingDestination || !onPickDestination) return;
    const nativeEvent = event?.nativeEvent || {};
    const coordinate = nativeEvent.lngLat || nativeEvent.coordinates || nativeEvent.coordinate;
    const longitude = Array.isArray(coordinate) ? Number(coordinate[0]) : Number(coordinate?.longitude ?? coordinate?.lng);
    const latitude = Array.isArray(coordinate) ? Number(coordinate[1]) : Number(coordinate?.latitude ?? coordinate?.lat);
    if (Number.isFinite(latitude) && Number.isFinite(longitude)) onPickDestination({ latitude, longitude });
  };

  return <Animated.View collapsable={false} style={[st.map, { height: mapHeight }]}>
    {mapProvider === 'yandex' ? (
      <YandexMapView
        key={'yandex-' + mapAttempt}
        ref={cameraRef}
        style={{ flex: 1 }}
        mapType="map"
        cameraPosition={cameraPosition}
        showUserPosition={false}
        onMapReady={() => setMapLoadState('ready')}
        onMapLoaded={({ nativeEvent }) => {
          const stats = nativeEvent || {};
          if (Number(stats.renderObjectCount) > 0 || Number(stats.tileMemoryUsage) > 0) {
            setMapLoadState('loaded');
          } else {
            console.warn('LadyGo Yandex MapKit reported an empty map; switching to MapLibre fallback.', stats);
            setMapProvider('maplibre');
            setMapLoadState('loading');
          }
        }}
        onMapPress={({ nativeEvent }) => {
          if (!allowPickDestination || !pickingDestination || !onPickDestination) return;
          const point = nativeEvent?.point;
          if (point?.latitude != null && point?.longitude != null) onPickDestination(point);
        }}
      >
        {pickup && <Marker point={{ latitude: Number(pickup.latitude), longitude: Number(pickup.longitude) }}>
          <View style={{ backgroundColor: P.green, borderColor: '#FFFFFF', borderWidth: 2, borderRadius: 16, minWidth: 30, height: 30, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 7 }}>
            <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>А</Text>
          </View>
        </Marker>}
        {destination && <Marker point={{ latitude: Number(destination.latitude), longitude: Number(destination.longitude) }}>
          <View style={{ backgroundColor: P.green, borderColor: '#FFFFFF', borderWidth: 2, borderRadius: 16, minWidth: 30, height: 30, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 7 }}>
            <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>Б</Text>
          </View>
        </Marker>}
        {route?.length > 1 && <Polyline points={route} strokeColor={P.green} strokeWidth={5} outlineColor="#FFFFFF" outlineWidth={2} />}
        {driverLocation && <Marker point={{ latitude: Number(driverLocation.latitude), longitude: Number(driverLocation.longitude) }}>
          <View style={{ backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 2, borderColor: P.green, padding: 5 }}>
            <LineIcon name="car" size={22} />
          </View>
        </Marker>}
      </YandexMapView>
    ) : (
      <MapLibreMap
        key={'maplibre-' + mapAttempt}
        style={{ flex: 1 }}
        mapStyle={P.map}
        androidView="texture"
        attribution
        onPress={handleFallbackMapPress}
        onDidFinishLoadingMap={() => setMapLoadState('ready')}
        onDidFinishRenderingMapFully={() => setMapLoadState('loaded')}
        onDidFailLoadingMap={() => setMapLoadState('failed')}
      >
        <MapLibreCamera
          ref={fallbackCameraRef}
          initialViewState={{
            center: [cameraPosition.longitude, cameraPosition.latitude],
            zoom: cameraPosition.zoom,
            pitch: cameraPosition.tilt
          }}
        />
        {route?.length > 1 && <MapLibreGeoJSONSource
          id="ladygo-fallback-route"
          data={{
            type: 'Feature',
            properties: {},
            geometry: {
              type: 'LineString',
              coordinates: route.map(point => [Number(point.longitude), Number(point.latitude)])
            }
          }}
        >
          <MapLibreLayer
            id="ladygo-fallback-route-line"
            type="line"
            paint={{ 'line-color': P.green, 'line-width': 5, 'line-opacity': 0.92 }}
          />
        </MapLibreGeoJSONSource>}
        {pickup && <MapLibreMarker lngLat={[Number(pickup.longitude), Number(pickup.latitude)]}>
          <View style={{ backgroundColor: P.green, borderColor: '#FFFFFF', borderWidth: 2, borderRadius: 16, minWidth: 30, height: 30, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 7 }}>
            <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>А</Text>
          </View>
        </MapLibreMarker>}
        {destination && <MapLibreMarker lngLat={[Number(destination.longitude), Number(destination.latitude)]}>
          <View style={{ backgroundColor: P.green, borderColor: '#FFFFFF', borderWidth: 2, borderRadius: 16, minWidth: 30, height: 30, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 7 }}>
            <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>Б</Text>
          </View>
        </MapLibreMarker>}
        {driverLocation && <MapLibreMarker lngLat={[Number(driverLocation.longitude), Number(driverLocation.latitude)]}>
          <View style={{ backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 2, borderColor: P.green, padding: 5 }}>
            <LineIcon name="car" size={22} />
          </View>
        </MapLibreMarker>}
      </MapLibreMap>
    )}
    {mapLoadState !== 'loaded' && <View style={{
      position: 'absolute', top: '38%', left: 22, right: 22, alignItems: 'center',
      padding: 16, borderRadius: 18, backgroundColor: 'rgba(255,252,246,0.96)',
      borderWidth: 1, borderColor: P.line, gap: 9
    }}>
      {mapLoadState !== 'failed' && <ActivityIndicator color={P.green} />}
      <Text style={{ color: P.ink, fontSize: 13, fontWeight: '700', textAlign: 'center' }}>
        {mapLoadState === 'failed'
          ? 'Не удалось загрузить карту. Можно указать адрес вручную.'
          : mapProvider === 'yandex'
            ? 'Подключаем Яндекс Карты…'
            : 'Подключаем резервную карту…'}
      </Text>
      {mapLoadState === 'failed' && <TouchableOpacity
        onPress={retryMap}
        accessibilityRole="button"
        style={{ minHeight: 44, minWidth: 140, paddingHorizontal: 18, borderRadius: 13, backgroundColor: P.green, alignItems: 'center', justifyContent: 'center' }}
      >
        <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>Повторить</Text>
      </TouchableOpacity>}
    </View>}
    <View style={st.mapControls}>
      <TouchableOpacity style={st.locateButton} onPress={handleLocate} accessibilityRole="button" accessibilityLabel="Определить местоположение">
        <Text style={st.locateButtonText}>➤</Text>
      </TouchableOpacity>
      <View style={st.mapControlRow}>
        <TouchableOpacity style={[st.mapControl, is3D && st.mapControlActive]} onPress={() => {
          setIs3D(value => !value);
          setCameraPosition(current => ({ ...current, tilt: is3D ? 0 : 45 }));
        }}><Text style={[st.mapControlText, is3D && st.mapControlTextActive]}>3D</Text></TouchableOpacity>
        <TouchableOpacity style={st.mapControl} onPress={() => {
          const next = Math.min(20, zoom + 1); setZoom(next);
          setCameraPosition(current => ({ ...current, zoom: next }));
        }}><Text style={st.mapControlText}>＋</Text></TouchableOpacity>
        <TouchableOpacity style={st.mapControl} onPress={() => {
          const next = Math.max(3, zoom - 1); setZoom(next);
          setCameraPosition(current => ({ ...current, zoom: next }));
        }}><Text style={st.mapControlText}>−</Text></TouchableOpacity>
      </View>
    </View>
    <View style={st.mapLabel}><View style={st.liveDot}/><Text style={st.mapLabelText}>
      {mapProvider === 'yandex' ? 'Яндекс Карты' : 'Резервная карта · OpenFreeMap'}
      {mapLoadState === 'loaded' ? '' : ' · загрузка'}
    </Text></View>
  </Animated.View>;
}

function normalizeRussianNationalPhone(value) {
  const digits = String(value || '').replace(/\D/g, '');
  const national = digits.length >= 10 && (digits.startsWith('7') || digits.startsWith('8'))
    ? digits.slice(1)
    : digits;
  return national.slice(0, 10);
}

function Field({ label, value, onChangeText, placeholder, onFocus, icon, autoCapitalize = 'sentences' }) {
  return <View style={st.field}>
    <View style={st.fieldIconWrap}><LineIcon name={icon === 'pickup' ? 'navigation' : 'pin'} size={23} color={P.green}/></View>
    <View style={{ flex: 1 }}>
      <Text style={st.fieldLabel}>{label}</Text>
      <Text numberOfLines={1} style={[st.fieldInput, !value && { color: "#8C918B" }]}>{value || placeholder}</Text>
    </View>
    <Text style={st.fieldChevron}>›</Text>
  </View>;
}

export default function LadyGoApp() {
  const offerAudioPlayer = useAudioPlayer(require('../assets/sounds/driver_order.wav'));
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [boot, setBoot] = useState(true);
  const [email, setEmail] = useState('');
  const [authMode, setAuthMode] = useState('phone');
  const [phoneDigitsInput, setPhoneDigitsInput] = useState('');
  const [password, setPassword] = useState('');
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState('ride');
  const [pickupText, setPickupText] = useState('');
  const pickupGeocodeRequest = useRef(0);
  const [destinationText, setDestinationText] = useState('');
  const [pickup, setPickup] = useState(null);
  const [destination, setDestination] = useState(null);
  const [pickingDestination, setPickingDestination] = useState(false);
  const [searchField, setSearchField] = useState('');
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [searching, setSearching] = useState(false);
  const [savedPlaces, setSavedPlaces] = useState([]);
  const [savedPlacesLoading, setSavedPlacesLoading] = useState(false);
  const [savedPlaceDrafts, setSavedPlaceDrafts] = useState({});
  const [pendingSavePlace, setPendingSavePlace] = useState('');
  const [savedPlaceLabel, setSavedPlaceLabel] = useState('');
  const [savedPlaceSaving, setSavedPlaceSaving] = useState(false);
  const [route, setRoute] = useState([]);
  const [routeInfo, setRouteInfo] = useState(null);
  const [tariff, setTariff] = useState('economy');
  const [quoteExpanded, setQuoteExpanded] = useState(false);
  const expandedMapHeight = Math.round(Math.min(640, Math.max(380, Dimensions.get('window').height * 0.58)));
  const mapHeight = useRef(new Animated.Value(expandedMapHeight)).current;
  const animateMapHeight = useCallback((collapsed) => {
    Animated.spring(mapHeight, { toValue: collapsed ? 220 : expandedMapHeight, useNativeDriver: false, speed: 16, bounciness: 2 }).start();
  }, [mapHeight, expandedMapHeight]);
  const mapPanResponder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dy) > 8 && Math.abs(gesture.dy) > Math.abs(gesture.dx) * 1.15,
    onPanResponderTerminationRequest: () => false,
    onPanResponderRelease: (_, gesture) => {
      if (gesture.dy < -22 || gesture.vy < -0.45) animateMapHeight(true);
      else if (gesture.dy > 22 || gesture.vy > 0.45) animateMapHeight(false);
    }
  }), [animateMapHeight]);
  const [payment, setPayment] = useState('cash');
  const [quote, setQuote] = useState(null);
  const [quoteError, setQuoteError] = useState('');
  const [quoteRefresh, setQuoteRefresh] = useState(0);
  const [orders, setOrders] = useState([]);
  const [activeOrder, setActiveOrder] = useState(null);
  const [phone, setPhone] = useState('');
  const [driverOrders, setDriverOrders] = useState([]);
  const [incomingOffer, setIncomingOffer] = useState(null);
  const [offerSecondsLeft, setOfferSecondsLeft] = useState(30);
  const offerSlideX = useRef(new Animated.Value(0)).current;
  const offerAutoHandled = useRef(false);
  const handledOfferId = useRef(null);
  const [driverPrices, setDriverPrices] = useState({});
  const [driverSection, setDriverSection] = useState('overview');
  const [driverLoading, setDriverLoading] = useState(false);
  const [driverOnline, setDriverOnline] = useState(false);
  const [driverPresenceLoading, setDriverPresenceLoading] = useState(false);
  const [driverLocation, setDriverLocation] = useState(null);
  const [driverRoute, setDriverRoute] = useState([]);
  const [driverRouteInfo, setDriverRouteInfo] = useState(null);
  const [driverRouteError, setDriverRouteError] = useState('');
  const [driverRouteRefresh, setDriverRouteRefresh] = useState(0);
  const [driverVehicle, setDriverVehicle] = useState(null);
  const [vehicleForm, setVehicleForm] = useState({ display_name: '', vehicle_make: '', vehicle_model: '', vehicle_color: '', vehicle_plate: '', vehicle_year: '' });
  const [vehiclePhotoPath, setVehiclePhotoPath] = useState('');
  const [vehiclePhotoPreview, setVehiclePhotoPreview] = useState('');
  const [driverPhotoPath, setDriverPhotoPath] = useState('');
  const [driverPhotoPreview, setDriverPhotoPreview] = useState('');
  const [driverPhotoUploading, setDriverPhotoUploading] = useState(false);
  const [vehicleSaving, setVehicleSaving] = useState(false);
  const [vehicleUploading, setVehicleUploading] = useState(false);
  const autoLocateStarted = useRef(false);
  const [adminOrders, setAdminOrders] = useState([]);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminApplications, setAdminApplications] = useState([]);
  const [adminDrivers, setAdminDrivers] = useState([]);
  const [supportSubject, setSupportSubject] = useState('');
  const [supportMessage, setSupportMessage] = useState('');
  const [supportSending, setSupportSending] = useState(false);
  const [myTickets, setMyTickets] = useState([]);
  const [adminTickets, setAdminTickets] = useState([]);
  const [adminReplyDrafts, setAdminReplyDrafts] = useState({});
  const [adminAccounts, setAdminAccounts] = useState([]);
  const [adminEmailDraft, setAdminEmailDraft] = useState('');
  const [adminAccountsLoading, setAdminAccountsLoading] = useState(false);
  const [adminSelectedDriverId, setAdminSelectedDriverId] = useState(null);
  const [adminSection, setAdminSection] = useState('applications');
  const [application, setApplication] = useState({ full_name: '', phone: '', experience: '', vehicle_make: '', vehicle_model: '', vehicle_color: '', vehicle_plate: '', vehicle_year: '', license_info: '' });
  const [applicationAdult, setApplicationAdult] = useState(false);
  const [applicationAvatar, setApplicationAvatar] = useState('');
  const [applicationVehiclePhoto, setApplicationVehiclePhoto] = useState('');
  const [applicationSaving, setApplicationSaving] = useState(false);
  const [myApplication, setMyApplication] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatDraft, setChatDraft] = useState('');
  const [chatSending, setChatSending] = useState(false);
  const [chatExpanded, setChatExpanded] = useState(false);
  const [ratedOrderIds, setRatedOrderIds] = useState([]);
  const [ratingOrderId, setRatingOrderId] = useState(null);
  const [ratingValue, setRatingValue] = useState(0);
  const [ratingSaving, setRatingSaving] = useState(false);
  const [driverRatingStats, setDriverRatingStats] = useState({});
  const [notifications, setNotifications] = useState([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);

  const loadProfile = useCallback(async u => {
    if (!u || !supabase) return;
    const { data } = await supabase.from('profiles').select('*').eq('id', u.id).maybeSingle();
    setProfile(data || { id: u.id, email: u.email, role: 'passenger' });
    setPhone(data?.phone || u.user_metadata?.phone || '');
  }, []);

  const loadOrders = useCallback(async () => {
    if (!session?.user?.id || !supabase) return;
    const { data, error } = await supabase.from('orders')
      .select('*').eq('passenger_id', session.user.id)
      .order('created_at', { ascending: false }).limit(50);
    if (error) {
      console.warn('LadyGo orders load failed:', error.message);
      return;
    }
    const rows = data || [];
    setOrders(rows.filter(o => ['completed','cancelled','declined'].includes(o.status)));
    const active = rows.find(o => ['new','accepted','arrived','in_progress'].includes(o.status)) || null;
    setActiveOrder(active);

    const { data: ownRatings } = await supabase.from('order_ratings')
      .select('order_id').eq('passenger_id', session.user.id);
    setRatedOrderIds((ownRatings || []).map(r => r.order_id));

    const driverIds = [...new Set(rows.map(o => o.driver_id).filter(Boolean))];
    if (driverIds.length) {
      const { data: stats } = await supabase.from('driver_rating_stats')
        .select('driver_id,average_rating,rating_count').in('driver_id', driverIds);
      if (stats) setDriverRatingStats(current => ({
        ...current, ...Object.fromEntries(stats.map(s => [s.driver_id, s]))
      }));
    }

    if (active?.driver_id && ['accepted','arrived','in_progress'].includes(active.status)) {
      const [vehicleResult, locationResult] = await Promise.all([
        supabase.from('driver_profiles')
          .select('display_name,phone,avatar_url,vehicle_make,vehicle_model,vehicle_color,vehicle_plate,vehicle_year,vehicle_photo_url')
          .eq('driver_id', active.driver_id).maybeSingle(),
        supabase.from('driver_locations')
          .select('latitude,longitude,heading,updated_at')
          .eq('driver_id', active.driver_id).maybeSingle()
      ]);
      const vehicle = vehicleResult.data;
      const [vehicleSigned, driverSigned] = await Promise.all([
        vehicle?.vehicle_photo_url ? supabase.storage.from('ladygo-driver-media').createSignedUrl(vehicle.vehicle_photo_url, 3600) : Promise.resolve({ data: null }),
        vehicle?.avatar_url ? supabase.storage.from('ladygo-driver-media').createSignedUrl(vehicle.avatar_url, 3600) : Promise.resolve({ data: null })
      ]);
      setDriverVehicle(vehicle ? {
        ...vehicle,
        vehicle_photo_signed_url: vehicleSigned.data?.signedUrl || null,
        driver_photo_signed_url: driverSigned.data?.signedUrl || null
      } : null);
      setDriverLocation(locationResult.data ? {
        latitude: Number(locationResult.data.latitude),
        longitude: Number(locationResult.data.longitude),
        heading: locationResult.data.heading,
        updated_at: locationResult.data.updated_at
      } : null);
    } else {
      setDriverVehicle(null);
      setDriverLocation(null);
    }
  }, [session?.user?.id]);

  const loadSavedPlaces = useCallback(async () => {
    if (!session?.user?.id || !supabase) {
      setSavedPlaces([]);
      return;
    }
    setSavedPlacesLoading(true);
    try {
      const { data, error } = await supabase.from('saved_places')
        .select('id,label,address,latitude,longitude,created_at')
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: true })
        .limit(30);
      if (error) throw error;
      setSavedPlaces(data || []);
      setSavedPlaceDrafts(Object.fromEntries((data || []).map(place => [place.id, place.label])));
    } catch (error) {
      console.warn('LadyGo saved places load failed:', error.message);
    } finally {
      setSavedPlacesLoading(false);
    }
  }, [session?.user?.id]);

  useEffect(() => {
    if (session?.user?.id) loadSavedPlaces();
    else setSavedPlaces([]);
  }, [session?.user?.id, loadSavedPlaces]);

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!supabase) { setBoot(false); return; }
      const { data } = await supabase.auth.getSession();
      if (alive && data.session) { setSession(data.session); await loadProfile(data.session.user); }
      if (alive) setBoot(false);
    })();
    const { data: listener } = supabase?.auth.onAuthStateChange(async (_event, next) => {
      setSession(next);
      if (next?.user) await loadProfile(next.user); else { setProfile(null); setOrders([]); setActiveOrder(null); }
    }) || { data: { subscription: null } };
    return () => { alive = false; listener?.subscription?.unsubscribe?.(); };
  }, [loadProfile]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      // Сначала закрываем экран поиска адреса.
      if (searchField) {
        setSearchField('');
        setSuggestions([]);
        setQuery('');
        Keyboard.dismiss();
        return true;
      }

      // Из внутренних разделов возвращаемся на главный экран заказа.
      if (tab !== 'ride') {
        setTab('ride');
        return true;
      }

      // На главном экране не закрываем приложение случайным нажатием.
      Alert.alert('Выйти из LadyGo?', 'Приложение останется открытым, если выбрать «Остаться».', [
        { text: 'Остаться', style: 'cancel' },
        { text: 'Выйти', style: 'destructive', onPress: () => BackHandler.exitApp() }
      ]);
      return true;
    });
    return () => subscription?.remove?.();
  }, [searchField, tab]);

  useEffect(() => {
    if (!session?.user?.id || profile?.role !== 'passenger' || !supabase) return;
    const channel = supabase.channel('ladygo-passenger-orders-' + session.user.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders',
        filter: 'passenger_id=eq.' + session.user.id }, () => loadOrders())
      .subscribe();
    return () => { supabase?.removeChannel?.(channel); };
  }, [session?.user?.id, profile?.role, loadOrders]);

  // Realtime can be delayed or unavailable on mobile networks. Poll the passenger's
  // own orders as a safety net so driver status transitions and completed trips appear.
  useEffect(() => {
    if (!session?.user?.id || profile?.role !== 'passenger' || !supabase) return;
    let refreshing = false;
    const refresh = async () => {
      if (refreshing) return;
      refreshing = true;
      try { await loadOrders(); } finally { refreshing = false; }
    };
    const timer = setInterval(refresh, 5000);
    return () => clearInterval(timer);
  }, [session?.user?.id, profile?.role, loadOrders]);

  useEffect(() => {
    if (activeOrder?.driver_id && ['accepted','arrived','in_progress'].includes(activeOrder.status)) {
      setTab('orders');
    }
  }, [activeOrder?.driver_id, activeOrder?.status]);

  useEffect(() => {
    if (!activeOrder?.id || activeOrder.status !== 'new' || !supabase) return;
    let running = false;
    const dispatch = async () => {
      if (running) return;
      running = true;
      try {
        await supabase.rpc('ladygo_dispatch_next_driver', { p_order_id: activeOrder.id });
        await loadOrders();
      } catch (_) {
        // Server owns matching; next poll retries safely.
      } finally { running = false; }
    };
    dispatch();
    const timer = setInterval(dispatch, 12000);
    return () => clearInterval(timer);
  }, [activeOrder?.id, activeOrder?.status, loadOrders]);

  useEffect(() => {
    if (!activeOrder?.driver_id || !['accepted','arrived','in_progress'].includes(activeOrder.status) || !supabase) return;
    const channel = supabase.channel('ladygo-driver-location-' + activeOrder.driver_id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'driver_locations',
        filter: 'driver_id=eq.' + activeOrder.driver_id }, payload => {
        const row = payload.new;
        if (row?.latitude != null && row?.longitude != null) setDriverLocation({
          latitude: Number(row.latitude), longitude: Number(row.longitude), heading: row.heading,
          updated_at: row.updated_at
        });
      }).subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [activeOrder?.driver_id, activeOrder?.status]);

  useEffect(() => {
    if (profile?.role !== 'driver' || !session?.user?.id || !driverOnline || !supabase) return;
    let alive = true;
    let watch = null;
    (async () => {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        await supabase.rpc('ladygo_driver_heartbeat', {
          p_is_online: false, p_latitude: null, p_longitude: null, p_heading: null
        });
        if (alive) setDriverOnline(false);
        return;
      }
      let backgroundGranted = false;
      try {
        const background = await Location.requestBackgroundPermissionsAsync();
        backgroundGranted = background.status === 'granted';
      } catch (_) {}
      if (backgroundGranted) {
        const alreadyStarted = await Location.hasStartedLocationUpdatesAsync(LADYGO_DRIVER_LOCATION_TASK);
        if (!alreadyStarted) {
          await Location.startLocationUpdatesAsync(LADYGO_DRIVER_LOCATION_TASK, {
            accuracy: Location.Accuracy.High,
            timeInterval: 6000,
            distanceInterval: 20,
            pausesUpdatesAutomatically: false,
            foregroundService: {
              notificationTitle: 'LadyGo — вы на линии',
              notificationBody: 'Обновляем местоположение, чтобы получать заказы рядом.',
              notificationColor: '#176344'
            }
          });
        }
      } else {
        // Foreground fallback: the driver can receive orders while the app remains open.
        watch = await Location.watchPositionAsync({
          accuracy: Location.Accuracy.High, timeInterval: 6000, distanceInterval: 20
        }, async position => {
          if (!alive) return;
          setDriverLocation({ latitude: position.coords.latitude, longitude: position.coords.longitude, heading: position.coords.heading });
          const { error } = await supabase.rpc('ladygo_driver_heartbeat', {
            p_is_online: true,
            p_latitude: position.coords.latitude,
            p_longitude: position.coords.longitude,
            p_heading: position.coords.heading
          });
          if (error) console.warn('LadyGo GPS heartbeat failed:', error.message);
        });
      }
    })().catch(error => console.warn('LadyGo GPS watcher failed:', error?.message));
    return () => {
      alive = false;
      watch?.remove?.();
      Promise.resolve(Location.hasStartedLocationUpdatesAsync?.(LADYGO_DRIVER_LOCATION_TASK))
        .then(started => started ? Location.stopLocationUpdatesAsync?.(LADYGO_DRIVER_LOCATION_TASK) : null)
        .catch(() => {});
      // PostgREST RPC builders are thenable, but are not guaranteed to expose .catch().
      // Wrap the request in a native Promise so unmount cleanup never throws during React's effect teardown.
      void Promise.resolve().then(() => supabase.rpc('ladygo_driver_heartbeat', {
        p_is_online: false, p_latitude: null, p_longitude: null, p_heading: null
      })).catch(() => {});
    };
  }, [profile?.role, session?.user?.id, driverOnline]);

  useEffect(() => {
    if (profile?.role !== 'driver' || !session?.user?.id || !supabase) return;
    loadDriverOrders();
    const channel = supabase.channel('ladygo-driver-dispatch-' + session.user.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'order_offers',
        filter: 'driver_id=eq.' + session.user.id }, () => loadDriverOrders())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders',
        filter: 'driver_id=eq.' + session.user.id }, () => loadDriverOrders())
      .subscribe();
    const refresh = setInterval(loadDriverOrders, 15000);
    return () => { clearInterval(refresh); supabase.removeChannel(channel); };
  }, [profile?.role, session?.user?.id, loadDriverOrders]);

  useEffect(() => {
    if (profile?.role !== 'driver' || !session?.user?.id || !supabase) return;
    const channel = supabase.channel('ladygo-own-driver-location-' + session.user.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'driver_locations', filter: 'driver_id=eq.' + session.user.id }, payload => {
        const row = payload.new;
        if (row?.latitude != null && row?.longitude != null) setDriverLocation({ latitude: Number(row.latitude), longitude: Number(row.longitude), heading: row.heading });
      }).subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [profile?.role, session?.user?.id]);

  useEffect(() => {
    if (profile?.role !== 'driver') {
      setDriverRoute([]);
      setDriverRouteInfo(null);
      setDriverRouteError('');
      return;
    }
    const active = driverOrders.find(order => order.driver_id === session?.user?.id && ['accepted','arrived','in_progress'].includes(order.status));
    if (!active) {
      setDriverRoute([]);
      setDriverRouteInfo(null);
      setDriverRouteError('');
      return;
    }
    let alive = true;
    const buildDriverRoute = async () => {
      const pickupPoint = active.pickup_lat != null && active.pickup_lng != null ? { latitude: Number(active.pickup_lat), longitude: Number(active.pickup_lng) } : null;
      const destinationPoint = active.destination_lat != null && active.destination_lng != null ? { latitude: Number(active.destination_lat), longitude: Number(active.destination_lng) } : null;
      const toPickup = active.status === 'accepted' && driverLocation && pickupPoint;
      const origin = toPickup ? driverLocation : pickupPoint;
      const target = toPickup ? pickupPoint : destinationPoint;
      if (!origin || !target || !supabase) {
        setDriverRoute([]);
        setDriverRouteInfo(null);
        setDriverRouteError('Не удалось определить точки маршрута.');
        return;
      }
      setDriverRouteError('');
      try {
        const { data, error } = await supabase.functions.invoke('pricing-service', {
          body: { action: 'route', points: [origin, target] }
        });
        if (error) throw error;
        if (data?.route_estimated === true) throw new Error('Точный автомобильный маршрут временно недоступен.');
        const points = (data?.route_points || []).map(point => ({
          latitude: Number(point.latitude), longitude: Number(point.longitude)
        })).filter(point => Number.isFinite(point.latitude) && Number.isFinite(point.longitude));
        if (points.length < 2) throw new Error('Сервер не вернул геометрию маршрута.');
        if (alive) {
          setDriverRoute(points);
          setDriverRouteInfo({
            km: Number(data.distance_km).toFixed(1),
            minutes: Math.round(Number(data.duration_min)),
            label: toPickup ? 'До пассажира' : 'До пункта назначения'
          });
        }
      } catch (error) {
        console.warn('LadyGo driver route failed:', error?.message || error);
        if (alive) {
          setDriverRoute([]);
          setDriverRouteInfo(null);
          setDriverRouteError(translateError(error));
        }
      }
    };
    buildDriverRoute();
    return () => { alive = false; };
  }, [profile?.role, session?.user?.id, driverOrders, driverLocation?.latitude, driverLocation?.longitude, driverRouteRefresh]);

  useEffect(() => {
    if (profile?.role !== 'driver' || !session?.user?.id || !supabase || !Device.isDevice) return;
    let alive = true;
    (async () => {
      try {
        if (Platform.OS === 'android') {
          await Notifications.setNotificationChannelAsync('driver-orders', {
            name: 'Уведомления LadyGo',
            importance: Notifications.AndroidImportance.HIGH,
            vibrationPattern: [0, 180, 100, 180],
            sound: 'default'
          });
          await Notifications.setNotificationChannelAsync('driver-order-offers-v2', {
            name: 'Новые заказы LadyGo',
            description: 'Звуковое оповещение о новом заказе водителю',
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 300, 150, 300, 150, 300],
            sound: 'driver_order.wav'
          });
        }
        let permission = await Notifications.getPermissionsAsync();
        if (permission.status !== 'granted') permission = await Notifications.requestPermissionsAsync();
        if (!alive || permission.status !== 'granted') return;
        const tokenResult = await Notifications.getExpoPushTokenAsync({
          projectId: '95ac82ec-010d-4770-9aba-9f52878e1b3b'
        });
        if (!alive || !tokenResult?.data) return;
        const { error } = await supabase.from('driver_push_tokens').upsert({
          driver_id: session.user.id,
          expo_push_token: tokenResult.data,
          device_platform: Platform.OS === 'ios' ? 'ios' : 'android',
          updated_at: new Date().toISOString()
        }, { onConflict: 'driver_id,expo_push_token' });
        if (error) console.warn('LadyGo push token registration failed:', error.message);
      } catch (error) {
        console.warn('LadyGo push registration unavailable:', error?.message);
      }
    })();
    const responseSubscription = Notifications.addNotificationResponseReceivedListener(() => {
      setTab('driver');
      loadDriverOrders();
    });
    return () => {
      alive = false;
      responseSubscription?.remove?.();
    };
  }, [profile?.role, session?.user?.id, loadDriverOrders]);

  useEffect(() => { if (session?.user) loadOrders(); }, [session, loadOrders]);


  useEffect(() => {
    if (!session?.user?.id || profile?.role !== 'passenger' || !supabase) { setMyApplication(null); return; }
    let alive = true;
    supabase.from('driver_applications').select('id,status,created_at,review_note,admin_note')
      .eq('user_id', session.user.id).order('created_at', { ascending: false }).limit(1).maybeSingle()
      .then(({ data }) => { if (alive) setMyApplication(data || null); });
    return () => { alive = false; };
  }, [session?.user?.id, profile?.role]);


  const loadNotifications = useCallback(async () => {
    if (!session?.user?.id || !supabase) return;
    setNotificationsLoading(true);
    try {
      const { data, error } = await supabase.from('notifications')
        .select('id,kind,title,body,created_at,read_at,order_id')
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: false }).limit(50);
      if (error) throw error;
      setNotifications(data || []);
    } catch (error) {
      Alert.alert('Уведомления', 'Не удалось загрузить уведомления. Проверь подключение и попробуй ещё раз.');
      console.warn('LadyGo notifications load failed:', error?.message);
    } finally { setNotificationsLoading(false); }
  }, [session?.user?.id]);

  const markNotificationRead = useCallback(async notification => {
    if (!notification?.id || notification.read_at || !supabase) return;
    const readAt = new Date().toISOString();
    const { error } = await supabase.from('notifications').update({ read_at: readAt })
      .eq('id', notification.id).eq('user_id', session.user.id);
    if (error) { Alert.alert('Не удалось обновить', 'Попробуй ещё раз.'); return; }
    setNotifications(current => current.map(item => item.id === notification.id ? { ...item, read_at: readAt } : item));
  }, [session?.user?.id]);

  const markAllNotificationsRead = useCallback(async () => {
    if (!session?.user?.id || !supabase) return;
    const readAt = new Date().toISOString();
    const { error } = await supabase.from('notifications').update({ read_at: readAt })
      .eq('user_id', session.user.id).is('read_at', null);
    if (error) { Alert.alert('Не удалось обновить', 'Попробуй ещё раз.'); return; }
    setNotifications(current => current.map(item => item.read_at ? item : { ...item, read_at: readAt }));
  }, [session?.user?.id]);

  useEffect(() => {
    if (!query.trim() || query.trim().length < 2) { setSuggestions([]); return; }
    let alive = true;
    const timer = setTimeout(async () => {
      setSearching(true);
      try { const result = await findAddresses(query, pickup); if (alive) setSuggestions(result); }
      catch (_) { if (alive) setSuggestions([]); }
      finally { if (alive) setSearching(false); }
    }, 400);
    return () => { alive = false; clearTimeout(timer); };
  }, [query, pickup?.latitude, pickup?.longitude]);

  const loadAdminOrders = useCallback(async () => {
    if (profile?.role !== 'admin' || !supabase) return;
    setAdminLoading(true);
    try {
      // Загружаем всю историю порциями, чтобы старые поездки не терялись из-за лимита Supabase.
      const allOrders = [];
      const pageSize = 500;
      for (let from = 0; ; from += pageSize) {
        const { data, error } = await supabase.from('orders')
          .select('id,pickup_address,destination_address,status,price_rub,estimated_price_rub,created_at,driver_id,requested_for,notes')
          .order('created_at', { ascending: false }).range(from, from + pageSize - 1);
        if (error) throw error;
        allOrders.push(...(data || []));
        if (!data || data.length < pageSize) break;
      }

      const driverIds = [...new Set(allOrders.map(o => o.driver_id).filter(Boolean))];
      let profiles = [];
      let applications = [];
      if (driverIds.length) {
        const [profileResult, applicationResult] = await Promise.all([
          supabase.from('driver_profiles')
            .select('driver_id,display_name,vehicle_make,vehicle_model,vehicle_color,vehicle_plate,vehicle_year')
            .in('driver_id', driverIds),
          supabase.from('driver_applications')
            .select('user_id,full_name,vehicle_make,vehicle_model,vehicle_plate,vehicle_color,vehicle_year,status')
            .in('user_id', driverIds).eq('status', 'approved')
        ]);
        if (profileResult.error) throw profileResult.error;
        if (applicationResult.error) throw applicationResult.error;
        profiles = profileResult.data || [];
        applications = applicationResult.data || [];
      }
      const profileById = new Map(profiles.map(d => [d.driver_id, d]));
      const applicationById = new Map(applications.map(d => [d.user_id, d]));
      setAdminOrders(allOrders.map(order => {
        const driver = profileById.get(order.driver_id) || {};
        const application = applicationById.get(order.driver_id) || {};
        return {
          ...order,
          driver_full_name: application.full_name || driver.display_name || 'Имя не указано',
          driver_vehicle_make: driver.vehicle_make || application.vehicle_make || '',
          driver_vehicle_model: driver.vehicle_model || application.vehicle_model || '',
          driver_vehicle_plate: driver.vehicle_plate || application.vehicle_plate || '',
          driver_vehicle_color: driver.vehicle_color || application.vehicle_color || '',
          driver_vehicle_year: driver.vehicle_year || application.vehicle_year || ''
        };
      }));
    } catch (e) {
      Alert.alert('Не удалось загрузить историю поездок', translateError(e));
    } finally {
      setAdminLoading(false);
    }
  }, [profile?.role]);

  const loadAdminApplications = useCallback(async () => {
    if (profile?.role !== 'admin' || !supabase) return;
    setAdminLoading(true);
    try {
      const { data, error } = await supabase.from('driver_applications').select('*').order('created_at', { ascending: false }).limit(100);
      if (error) throw error;
      const withSignedPhotos = await Promise.all((data || []).map(async item => {
        const [avatarResult, vehicleResult] = await Promise.all([
          item.avatar_url ? supabase.storage.from('ladygo-driver-media').createSignedUrl(item.avatar_url, 3600) : Promise.resolve({ data: null }),
          item.vehicle_photo_url ? supabase.storage.from('ladygo-driver-media').createSignedUrl(item.vehicle_photo_url, 3600) : Promise.resolve({ data: null })
        ]);
        return {
          ...item,
          avatar_signed_url: avatarResult.data?.signedUrl || null,
          vehicle_photo_signed_url: vehicleResult.data?.signedUrl || null
        };
      }));
      setAdminApplications(withSignedPhotos);
    } catch (e) { Alert.alert('Не удалось загрузить заявки', translateError(e)); }
    finally { setAdminLoading(false); }
  }, [profile?.role]);

  const loadAdminDrivers = useCallback(async () => {
    if (profile?.role !== 'admin' || !supabase) return;
    try {
      // The admin-only RPC returns live presence, trip state, GPS and freeze data
      // under a server-side admin check; do not read private presence rows directly.
      const { data, error } = await supabase.rpc('ladygo_admin_list_live_drivers');
      if (error) throw error;
      setAdminDrivers((data || []).map(driver => ({
        ...driver,
        display_name: driver.full_name,
        presence: { updated_at: driver.presence_updated_at, online_since: driver.online_since },
        freeze: driver.frozen_until ? { expires_at: driver.frozen_until, reason: driver.freeze_reason } : null,
        is_on_line: ['available','in_order'].includes(driver.driver_status)
      })));
    } catch (e) {
      Alert.alert('Не удалось загрузить водителей', translateError(e));
    }
  }, [profile?.role]);

  const freezeAdminDriver = (driver, hours) => {
    Alert.alert('Заморозить водителя?', `${driver.display_name || 'Водитель'} не сможет выходить на линию ${hours} ч.`, [
      { text: 'Отмена', style: 'cancel' },
      { text: 'Заморозить', style: 'destructive', onPress: async () => {
        try {
          const { error } = await supabase.rpc('ladygo_admin_freeze_driver', {
            p_driver_id: driver.driver_id,
            p_duration_hours: hours,
            p_reason: 'Временная блокировка администратором'
          });
          if (error) throw error;
          await loadAdminDrivers();
          Alert.alert('Водитель заморожен', 'Выход на линию и получение новых заказов заблокированы.');
        } catch (e) { Alert.alert('Не удалось заморозить водителя', translateError(e)); }
      }}
    ]);
  };

  const unfreezeAdminDriver = (driver) => {
    Alert.alert('Разморозить водителя?', 'Разрешить водителю снова выходить на линию?', [
      { text: 'Отмена', style: 'cancel' },
      { text: 'Разморозить', onPress: async () => {
        try {
          const { error } = await supabase.rpc('ladygo_admin_unfreeze_driver', { p_driver_id: driver.driver_id });
          if (error) throw error;
          await loadAdminDrivers();
          Alert.alert('Готово', 'Водитель снова может выходить на линию.');
        } catch (e) { Alert.alert('Не удалось разморозить водителя', translateError(e)); }
      }}
    ]);
  };

  useEffect(() => {
    if (profile?.role !== 'admin' || !supabase) return;
    loadAdminDrivers();
    const channel = supabase.channel('ladygo-admin-live-drivers')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'driver_presence' }, loadAdminDrivers)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'driver_freezes' }, loadAdminDrivers)
      .subscribe();
    const refresh = setInterval(loadAdminDrivers, 15000);
    return () => { clearInterval(refresh); supabase.removeChannel(channel); };
  }, [profile?.role, loadAdminDrivers]);

  const loadAdminAccounts = useCallback(async () => {
    if (!profile?.is_super_admin || !supabase) return;
    setAdminAccountsLoading(true);
    try {
      const { data, error } = await supabase.rpc('ladygo_list_admins');
      if (error) throw error;
      setAdminAccounts(data || []);
    } catch (e) {
      Alert.alert('Не удалось загрузить администраторов', translateError(e));
    } finally {
      setAdminAccountsLoading(false);
    }
  }, [profile?.is_super_admin]);

  const changeAdminAccess = async (email, grantAccess) => {
    if (!profile?.is_super_admin || !supabase) return;
    try {
      const { error } = await supabase.rpc('ladygo_set_admin_by_email', {
        target_email: email,
        grant_access: grantAccess
      });
      if (error) throw error;
      await loadAdminAccounts();
      setAdminEmailDraft('');
      Alert.alert(grantAccess ? 'Администратор назначен' : 'Права сняты', grantAccess ? 'Пользователь получил права администратора.' : 'Пользователь больше не администратор.');
    } catch (e) {
      Alert.alert('Не удалось изменить права', translateError(e));
    }
  };

  const loadMyTickets = useCallback(async () => {
    if (!session?.user?.id || !supabase) return;
    const { data, error } = await supabase.from('support_tickets').select('id,subject,message,status,admin_reply,created_at,updated_at').eq('user_id', session.user.id).order('created_at', { ascending: false }).limit(50);
    if (!error) setMyTickets(data || []);
  }, [session?.user?.id]);

  const loadAdminTickets = useCallback(async () => {
    if (profile?.role !== 'admin' || !supabase) return;
    const { data, error } = await supabase.from('support_tickets').select('id,user_id,subject,message,status,admin_reply,created_at,updated_at').order('created_at', { ascending: false }).limit(100);
    if (error) Alert.alert('Не удалось загрузить обращения', translateError(error));
    else setAdminTickets(data || []);
  }, [profile?.role]);

  const submitSupportTicket = async () => {
    const subject = supportSubject.trim();
    const message = supportMessage.trim();
    if (!session?.user?.id || supportSending) return;
    if (subject.length < 3 || message.length < 10) {
      Alert.alert('Заполни обращение', 'Тема — минимум 3 символа, сообщение — минимум 10.');
      return;
    }
    setSupportSending(true);
    try {
      const { error } = await supabase.from('support_tickets').insert({ user_id: session.user.id, subject, message });
      if (error) throw error;
      setSupportSubject('');
      setSupportMessage('');
      await loadMyTickets();
      Alert.alert('Обращение отправлено', 'Оно сохранено в системе поддержки LadyGo.');
    } catch (e) { Alert.alert('Не удалось отправить обращение', translateError(e)); }
    finally { setSupportSending(false); }
  };

  const setSupportTicketStatus = async (ticket, status) => {
    try {
      const { error } = await supabase.from('support_tickets').update({ status, updated_at: new Date().toISOString() }).eq('id', ticket.id);
      if (error) throw error;
      await loadAdminTickets();
    } catch (e) { Alert.alert('Не удалось обновить обращение', translateError(e)); }
  };

  const saveSupportReply = async ticket => {
    const reply = String(adminReplyDrafts[ticket.id] || '').trim();
    if (reply.length < 3) {
      Alert.alert('Добавь ответ', 'Ответ должен содержать не менее 3 символов.');
      return;
    }
    try {
      const { error } = await supabase.from('support_tickets').update({
        admin_reply: reply,
        status: 'closed',
        updated_at: new Date().toISOString()
      }).eq('id', ticket.id);
      if (error) throw error;
      setAdminReplyDrafts(current => ({ ...current, [ticket.id]: '' }));
      await loadAdminTickets();
      Alert.alert('Ответ сохранён', 'Обращение закрыто после ответа.');
    } catch (e) { Alert.alert('Не удалось сохранить ответ', translateError(e)); }
  };

  const reviewDriverApplication = async (item, status) => {
    const label = status === 'approved' ? 'одобрить' : 'отклонить';
    Alert.alert('Проверка заявки', `Точно ${label} заявку ${item.full_name}?`, [
      { text: 'Отмена', style: 'cancel' },
      { text: status === 'approved' ? 'Одобрить' : 'Отклонить', style: status === 'rejected' ? 'destructive' : 'default', onPress: async () => {
        setAdminLoading(true);
        try {
          const { error } = await supabase.from('driver_applications').update({ status }).eq('id', item.id).eq('status', 'pending');
          if (error) throw error;
          await loadAdminApplications();
          await loadAdminDrivers();
          Alert.alert(status === 'approved' ? 'Заявка одобрена' : 'Заявка отклонена', status === 'approved' ? 'Аккаунт получил роль водителя.' : 'Заявка отмечена как отклонённая.');
        } catch (e) { Alert.alert('Не удалось обработать заявку', translateError(e)); }
        finally { setAdminLoading(false); }
      }}
    ]);
  };

  const uploadApplicationPhoto = async kind => {
    // Driver application photos must be captured live with the camera; gallery selection is intentionally disabled.
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) { Alert.alert('Нужен доступ к камере', 'Разреши доступ к камере, чтобы сделать фото прямо сейчас. Выбрать готовое фото из галереи нельзя.'); return; }
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: kind === 'avatar' ? [1,1] : [4,3], quality: 0.78, base64: true });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    try {
      if (!asset.base64) throw new Error('Не удалось прочитать фото. Выбери его ещё раз.');
      const mime = ['image/jpeg','image/png','image/webp'].includes(asset.mimeType) ? asset.mimeType : 'image/jpeg';
      const bytes = decodeBase64Image(asset.base64);
      if (!bytes.length) throw new Error('Фото пустое или повреждено.');
      if (bytes.length > 5 * 1024 * 1024) throw new Error('Файл больше 5 МБ. Выбери изображение меньшего размера.');
      const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
      const path = `${session.user.id}/application-${kind}-${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from('ladygo-driver-media').upload(path, bytes, { contentType: mime, upsert: false });
      if (error) throw error;
      // Bucket is private: save the object path, never a public URL.
      if (kind === 'avatar') setApplicationAvatar(path); else setApplicationVehiclePhoto(path);
      Alert.alert('Фото добавлено', 'Фотография прикреплена к заявке.');
    } catch (e) { Alert.alert('Не удалось загрузить фото', translateError(e)); }
  };

  const submitDriverApplication = async () => {
    if (!session?.user?.id || applicationSaving) return;
    if (!applicationAdult) { Alert.alert('Подтверди возраст', 'Подать заявку на работу водителем можно только с 18 лет.'); return; }
    if (!application.full_name.trim() || !application.phone.trim() || !application.vehicle_make.trim() || !application.vehicle_model.trim()) {
      Alert.alert('Заполни обязательные поля', 'Нужны ФИО, телефон, марка и модель автомобиля.'); return;
    }
    setApplicationSaving(true);
    try {
      const { data: pendingApplication, error: pendingError } = await supabase.from('driver_applications')
        .select('id').eq('user_id', session.user.id).eq('status', 'pending').limit(1).maybeSingle();
      if (pendingError) throw pendingError;
      if (pendingApplication) {
        Alert.alert('Заявка уже на проверке', 'Повторно отправлять анкету не нужно. Администратор рассмотрит текущую заявку.');
        setMyApplication({ status: 'pending' });
        setTab('profile');
        return;
      }
      const { error } = await supabase.from('driver_applications').insert({
        user_id: session.user.id, full_name: application.full_name.trim(), phone: application.phone.trim(),
        experience: application.experience.trim() || null, license_info: application.license_info.trim() || 'Документы будут проверены администратором лично.',
        vehicle_make: application.vehicle_make.trim(), vehicle_model: application.vehicle_model.trim(),
        vehicle_color: application.vehicle_color.trim() || null, vehicle_plate: application.vehicle_plate.trim() || null,
        vehicle_year: application.vehicle_year.trim() ? Number(application.vehicle_year) : null,
        avatar_url: applicationAvatar || null, vehicle_photo_url: applicationVehiclePhoto || null,
        vehicle_class: 'economy', status: 'pending'
      });
      if (error) throw error;
      const { data } = await supabase.from('driver_applications').select('*').eq('user_id', session.user.id).order('created_at', { ascending: false }).limit(1).maybeSingle();
      setMyApplication(data || { status: 'pending' });
      Alert.alert('Заявка отправлена', 'Она появится в панели администратора после обновления.');
      setTab('profile');
    } catch (e) { Alert.alert('Не удалось отправить заявку', translateError(e)); }
    finally { setApplicationSaving(false); }
  };

  useEffect(() => {
    let alive = true;
    if (profile?.role !== 'driver' || !session?.user?.id || !supabase) return () => { alive = false; };
    (async () => {
      const { data } = await supabase.from('driver_profiles').select('display_name,avatar_url,vehicle_make,vehicle_model,vehicle_color,vehicle_plate,vehicle_year,vehicle_photo_url').eq('driver_id', session.user.id).maybeSingle();
      if (!alive) return;
      setVehicleForm({ display_name: data?.display_name || '', vehicle_make: data?.vehicle_make || '', vehicle_model: data?.vehicle_model || '', vehicle_color: data?.vehicle_color || '', vehicle_plate: data?.vehicle_plate || '', vehicle_year: data?.vehicle_year ? String(data.vehicle_year) : '' });
      setVehiclePhotoPath(data?.vehicle_photo_url || '');
      setDriverPhotoPath(data?.avatar_url || '');
      if (data?.avatar_url) {
        const { data: signedAvatar } = await supabase.storage.from('ladygo-driver-media').createSignedUrl(data.avatar_url, 3600);
        if (alive) setDriverPhotoPreview(signedAvatar?.signedUrl || '');
      } else if (alive) setDriverPhotoPreview('');
      if (data?.vehicle_photo_url) {
        const { data: signed } = await supabase.storage.from('ladygo-driver-media').createSignedUrl(data.vehicle_photo_url, 3600);
        if (alive) setVehiclePhotoPreview(signed?.signedUrl || '');
      } else if (alive) setVehiclePhotoPreview('');
    })().catch(() => {});
    return () => { alive = false; };
  }, [profile?.role, session?.user?.id]);

  const chooseVehiclePhoto = async () => {
    if (vehicleUploading || !session?.user?.id) return;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) { Alert.alert('Нужен доступ к фото', 'Разреши доступ к галерее, чтобы добавить фотографию автомобиля.'); return; }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [4, 3], quality: 0.82, base64: true });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    setVehicleUploading(true);
    try {
      if (!asset.base64) throw new Error('Не удалось прочитать выбранное фото. Выбери изображение ещё раз.');
      const mime = ['image/jpeg', 'image/png', 'image/webp'].includes(asset.mimeType) ? asset.mimeType : 'image/jpeg';
      const bytes = decodeBase64Image(asset.base64);
      if (!bytes.length) throw new Error('Фото пустое или повреждено. Выбери другое изображение.');
      if (bytes.length > 5 * 1024 * 1024) throw new Error('Файл больше 5 МБ. Выбери изображение меньшего размера.');
      const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
      const path = `${session.user.id}/vehicle-${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from('ladygo-driver-media').upload(path, bytes, { contentType: mime, upsert: false });
      if (error) throw error;
      const { data: signed } = await supabase.storage.from('ladygo-driver-media').createSignedUrl(path, 3600);
      setVehiclePhotoPath(path);
      setVehiclePhotoPreview(signed?.signedUrl || asset.uri);
    } catch (e) { Alert.alert('Не удалось загрузить фото', translateError(e)); }
    finally { setVehicleUploading(false); }
  };

  const chooseDriverPhoto = async () => {
    if (driverPhotoUploading || !session?.user?.id) return;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) { Alert.alert('Нужен доступ к фото', 'Разреши доступ к галерее, чтобы добавить фотографию профиля водителя.'); return; }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.82, base64: true });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    setDriverPhotoUploading(true);
    try {
      if (!asset.base64) throw new Error('Не удалось прочитать выбранное фото. Выбери изображение ещё раз.');
      const mime = ['image/jpeg', 'image/png', 'image/webp'].includes(asset.mimeType) ? asset.mimeType : 'image/jpeg';
      const bytes = decodeBase64Image(asset.base64);
      if (!bytes.length) throw new Error('Фото пустое или повреждено. Выбери другое изображение.');
      if (bytes.length > 5 * 1024 * 1024) throw new Error('Файл больше 5 МБ. Выбери изображение меньшего размера.');
      const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
      const path = `${session.user.id}/avatar-${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from('ladygo-driver-media').upload(path, bytes, { contentType: mime, upsert: false });
      if (error) throw error;
      const { data: signed } = await supabase.storage.from('ladygo-driver-media').createSignedUrl(path, 3600);
      setDriverPhotoPath(path);
      setDriverPhotoPreview(signed?.signedUrl || asset.uri);
    } catch (e) { Alert.alert('Не удалось загрузить фото', translateError(e)); }
    finally { setDriverPhotoUploading(false); }
  };

  const saveVehicleProfile = async () => {
    if (!session?.user?.id || vehicleSaving) return;
    if (!vehicleForm.vehicle_make.trim() || !vehicleForm.vehicle_model.trim()) { Alert.alert('Заполни данные машины', 'Укажи марку и модель автомобиля.'); return; }
    const year = vehicleForm.vehicle_year.trim() ? Number(vehicleForm.vehicle_year) : null;
    if (year !== null && (!Number.isInteger(year) || year < 1950 || year > new Date().getFullYear() + 1)) { Alert.alert('Проверь год выпуска', 'Укажи корректный год автомобиля.'); return; }
    setVehicleSaving(true);
    try {
      const { error } = await supabase.from('driver_profiles').upsert({
        driver_id: session.user.id, display_name: vehicleForm.display_name.trim(), avatar_url: driverPhotoPath || null,
        vehicle_make: vehicleForm.vehicle_make.trim(), vehicle_model: vehicleForm.vehicle_model.trim(),
        vehicle_color: vehicleForm.vehicle_color.trim() || null, vehicle_plate: vehicleForm.vehicle_plate.trim() || null,
        vehicle_year: year, vehicle_photo_url: vehiclePhotoPath || null, updated_at: new Date().toISOString()
      }, { onConflict: 'driver_id' });
      if (error) throw error;
      Alert.alert('Сохранено', 'Данные автомобиля обновлены. Пассажир увидит их после назначения поездки.');
      if (activeOrder?.driver_id === session.user.id) await loadOrders();
    } catch (e) { Alert.alert('Не удалось сохранить автомобиль', translateError(e)); }
    finally { setVehicleSaving(false); }
  };
  const loadDriverOrders = useCallback(async () => {
    if (!session?.user?.id || profile?.role !== 'driver' || !supabase) return;
    setDriverLoading(true);
    try {
      const [presenceResult, offersResult, mineResult] = await Promise.all([
        supabase.from('driver_presence').select('is_online,updated_at').eq('driver_id', session.user.id).maybeSingle(),
        supabase.from('order_offers').select('id,order_id,expires_at')
          .eq('driver_id', session.user.id).eq('status', 'pending')
          .gt('expires_at', new Date().toISOString()).order('offered_at', { ascending: false }),
        supabase.from('orders').select('*').eq('driver_id', session.user.id)
          .order('created_at', { ascending: false }).limit(50)
      ]);
      if (presenceResult.error && presenceResult.error.code !== 'PGRST116') throw presenceResult.error;
      if (offersResult.error) throw offersResult.error;
      if (mineResult.error) throw mineResult.error;
      const offers = offersResult.data || [];
      const ids = offers.map(o => o.order_id);
      let offered = [];
      if (ids.length) {
        const { data, error } = await supabase.from('orders').select('*').in('id', ids);
        if (error) throw error;
        offered = (data || []).map(order => {
          const offer = offers.find(item => item.order_id === order.id);
          return { ...order, offer_id: offer?.id, offer_expires_at: offer?.expires_at };
        });
      }
      const assigned = mineResult.data || [];
      setDriverOrders([...offered, ...assigned.filter(o => !offered.some(x => x.id === o.id))]);
      const presenceFresh = presenceResult.data?.updated_at &&
        Date.now() - new Date(presenceResult.data.updated_at).getTime() < 90000;
      setDriverOnline(Boolean(presenceResult.data?.is_online && presenceFresh));
      if (presenceResult.data?.is_online && !presenceFresh) {
        await supabase.rpc('ladygo_driver_heartbeat', {
          p_is_online: false, p_latitude: null, p_longitude: null, p_heading: null
        });
      }
    } catch (e) {
      Alert.alert('Не удалось загрузить заказы', translateError(e));
    } finally { setDriverLoading(false); }
  }, [session?.user?.id, profile?.role]);

  const toggleDriverShift = async () => {
    if (!session?.user?.id || driverPresenceLoading) return;
    if (driverOnline) {
      const activeTrip = driverOrders.find(order => order.driver_id === session.user.id && ['accepted','arrived','in_progress'].includes(order.status));
      if (activeTrip) {
        Alert.alert('Нельзя завершить смену', 'У вас есть активная поездка. Сначала завершите её, после этого можно будет выйти с линии.');
        return;
      }
      if (incomingOffer) {
        Alert.alert('Есть новый заказ', 'Сначала примите заказ или отклоните предложение.');
        return;
      }
    }
    setDriverPresenceLoading(true);
    try {
      if (driverOnline) {
        const { error } = await supabase.rpc('ladygo_driver_heartbeat', {
          p_is_online: false, p_latitude: null, p_longitude: null, p_heading: null
        });
        if (error) throw error;
        setDriverOnline(false);
        Alert.alert('Вы не на линии', 'Новые заказы больше не будут поступать.');
      } else {
        const permission = await Location.requestForegroundPermissionsAsync();
        if (permission.status !== 'granted') {
          Alert.alert('Нужна геолокация', 'Разреши доступ к местоположению, чтобы получать заказы поблизости.');
          return;
        }
        const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        const { error } = await supabase.rpc('ladygo_driver_heartbeat', {
          p_is_online: true,
          p_latitude: position.coords.latitude,
          p_longitude: position.coords.longitude,
          p_heading: position.coords.heading
        });
        if (error) throw error;
        setDriverOnline(true);
        Alert.alert('Вы на линии', 'LadyGo ищет заказы рядом с вами.');
        await loadDriverOrders();
      }
    } catch (e) {
      Alert.alert('Не удалось изменить статус', translateError(e));
    } finally { setDriverPresenceLoading(false); }
  };

  const acceptDriverOrder = async order => {
    if (!order?.id || !order?.offer_id || busy || offerAutoHandled.current) return;
    offerAutoHandled.current = true;
    handledOfferId.current = order.offer_id;
    Vibration.cancel();
    const price = Number(order.estimated_price_rub || order.price_rub || driverPrices[order.id]);
    if (!Number.isFinite(price) || price <= 0) {
      offerAutoHandled.current = false;
      handledOfferId.current = null;
      Alert.alert('Цена не рассчитана', 'Заказ нельзя принять: отсутствует подтверждённая стоимость.');
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.rpc('ladygo_accept_order', {
        p_order_id: order.id, p_price: price
      });
      if (error) throw error;
      setIncomingOffer(null);
      await loadDriverOrders();
      Alert.alert('Заказ назначен вам', 'Пассажир увидит ваши данные и статус поездки.');
    } catch (e) {
      offerAutoHandled.current = false;
      handledOfferId.current = null;
      Alert.alert('Не удалось принять заказ', translateError(e));
      await loadDriverOrders();
    } finally { setBusy(false); }
  };

  const declineDriverOrder = async (order, automatic = false) => {
    if (!order?.id || !order?.offer_id) return;
    if (offerAutoHandled.current && !automatic && incomingOffer?.offer_id === order.offer_id) return;
    offerAutoHandled.current = true;
    handledOfferId.current = order.offer_id;
    Vibration.cancel();
    if (incomingOffer?.offer_id === order.offer_id) setIncomingOffer(null);
    try {
      const { error } = await supabase.rpc('ladygo_decline_order', { p_order_id: order.id });
      if (error) throw error;
      await loadDriverOrders();
    } catch (e) {
      if (!automatic) {
        offerAutoHandled.current = false;
        handledOfferId.current = null;
      }
      Alert.alert('Не удалось отклонить заказ', translateError(e));
      await loadDriverOrders();
    }
  };

  useEffect(() => {
    if (profile?.role !== 'driver' || !driverOnline) {
      setIncomingOffer(null);
      return;
    }
    const nextOffer = driverOrders.find(order => order.offer_id && order.offer_expires_at);
    setIncomingOffer(current => {
      if (!nextOffer) return null;
      if (handledOfferId.current === nextOffer.offer_id) return null;
      if (current?.offer_id === nextOffer.offer_id) return current;
      offerAutoHandled.current = false;
      offerSlideX.setValue(0);
      return nextOffer;
    });
  }, [driverOrders, driverOnline, profile?.role]);

  useEffect(() => {
    if (!incomingOffer?.offer_id || !incomingOffer?.offer_expires_at) {
      setOfferSecondsLeft(30);
      Vibration.cancel();
      return;
    }
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((new Date(incomingOffer.offer_expires_at).getTime() - Date.now()) / 1000));
      setOfferSecondsLeft(remaining);
      if (remaining <= 0 && !offerAutoHandled.current) {
        offerAutoHandled.current = true;
        Vibration.cancel();
        declineDriverOrder(incomingOffer, true);
      }
    };
    tick();
    const timer = setInterval(tick, 200);
    return () => clearInterval(timer);
  }, [incomingOffer?.offer_id]);

  useEffect(() => {
    if (!incomingOffer?.offer_id) {
      Vibration.cancel();
      return;
    }
    Vibration.vibrate([0, 650, 250, 650, 250, 650], true);
    return () => Vibration.cancel();
  }, [incomingOffer?.offer_id]);

  // Loop the bundled offer tone continuously while the 15-second offer is active.
  // The player is stopped and rewound immediately when the offer ends or is handled.
  useEffect(() => {
    if (!incomingOffer?.offer_id || !incomingOffer?.offer_expires_at || !driverOnline || profile?.role !== 'driver') {
      offerAudioPlayer.pause();
      offerAudioPlayer.seekTo(0);
      return;
    }
    try {
      offerAudioPlayer.volume = 1.0;
      offerAudioPlayer.loop = true;
      offerAudioPlayer.seekTo(0);
      offerAudioPlayer.play();
    } catch (error) {
      console.warn('LadyGo looping offer audio failed:', error?.message);
    }
    return () => {
      offerAudioPlayer.pause();
      offerAudioPlayer.seekTo(0);
    };
  }, [incomingOffer?.offer_id, incomingOffer?.offer_expires_at, driverOnline, profile?.role]);

  const offerPanResponder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_, gesture) => gesture.dx > 4,
    onPanResponderMove: (_, gesture) => {
      offerSlideX.setValue(Math.max(0, Math.min(gesture.dx, 205)));
    },
    onPanResponderRelease: (_, gesture) => {
      if (gesture.dx >= 125 && incomingOffer && !busy) {
        Animated.timing(offerSlideX, { toValue: 205, duration: 120, useNativeDriver: true }).start(() => {
          acceptDriverOrder(incomingOffer);
        });
      } else {
        Animated.spring(offerSlideX, { toValue: 0, useNativeDriver: true, speed: 22, bounciness: 5 }).start();
      }
    },
    onPanResponderTerminate: () => {
      Animated.spring(offerSlideX, { toValue: 0, useNativeDriver: true }).start();
    }
  }), [incomingOffer, busy, offerSlideX, acceptDriverOrder]);

  const updateDriverStatus = async (order, status) => {
    if (!order?.id) return;
    setBusy(true);
    try {
      const { error } = await supabase.rpc('ladygo_update_trip_status', {
        p_order_id: order.id, p_status: status
      });
      if (error) throw error;
      await loadDriverOrders();
    } catch (e) {
      Alert.alert('Не удалось обновить поездку', translateError(e));
    } finally { setBusy(false); }
  };

  const submitDriverRating = async order => {
    if (!session?.user?.id || !order?.driver_id || order.status !== 'completed' || ratingValue < 1 || ratingValue > 5 || ratingSaving) return;
    setRatingSaving(true);
    try {
      const { error } = await supabase.from('order_ratings').insert({ order_id: order.id, passenger_id: session.user.id, driver_id: order.driver_id, rating: ratingValue });
      if (error) throw error;
      setRatedOrderIds(current => [...current, order.id]);
      setRatingOrderId(null);
      setRatingValue(0);
      await loadOrders();
      Alert.alert('Спасибо за оценку!', 'Твоя оценка сохранена и повлияет на рейтинг водителя.');
    } catch (e) {
      const duplicate = /duplicate|unique/i.test(String(e?.message || ''));
      Alert.alert('Не удалось сохранить оценку', duplicate ? 'Эта поездка уже оценена.' : translateError(e));
      if (duplicate) setRatedOrderIds(current => [...new Set([...current, order.id])]);
    } finally { setRatingSaving(false); }
  };
  const signIn = async () => {
    const isPhoneMode = authMode === 'phone' || register;
    const identifier = isPhoneMode ? '+7' + phoneDigitsInput : email.trim();
    const phoneDigits = identifier.replace(/\D/g, '');
    const isEmail = !isPhoneMode && identifier.includes('@');
    if (password.length < 6) return Alert.alert('Проверь пароль', 'Пароль должен содержать не менее 6 символов.');
    if (isPhoneMode && phoneDigitsInput.length !== 10) {
      return Alert.alert('Проверь номер', 'Введи все 10 цифр номера после фиксированного +7.');
    }
    if (!isPhoneMode && !isEmail) {
      return Alert.alert('Проверь email', 'Укажи корректный адрес электронной почты.');
    }
    // Для двух существующих аккаунтов телефон служит новым логином:
    // авторизация идёт в прежний Supabase Auth аккаунт, поэтому пароль и ID сохраняются.
    // Остальные телефонные аккаунты используют технический email; SMS-кода здесь нет.
    const legacyPhoneLogins = {
      '79911124353': 'nasral08.16@gmail.com',
      '79911116922': 'ladygoadmin@gmail.com',
    };
    const authEmail = isEmail && !register
      ? identifier.toLowerCase()
      : (!register && legacyPhoneLogins[phoneDigits]
        ? legacyPhoneLogins[phoneDigits]
        : 'phone-' + phoneDigits + '@auth.ladygo.app');
    setBusy(true);
    try {
      const result = register
        ? await supabase.auth.signUp({ email: authEmail, password, options: { data: { phone: phoneDigits } } })
        : await supabase.auth.signInWithPassword({ email: authEmail, password });
      if (result.error) throw result.error;
      // public.handle_new_user() creates the passenger profile transactionally.
      // Do not upsert profiles from the client: profiles has no client INSERT/UPDATE policy.
      if (register && !result.data.session) Alert.alert('Требуется настройка', 'В Supabase включено подтверждение email. Для этого временного способа его нужно отключить; SMS-подтверждения пока нет.');
    } catch (e) { Alert.alert('Не удалось войти', translateError(e)); }
    finally { setBusy(false); }
  };

  const locate = async ({ silent = false } = {}) => {
    const requestId = ++pickupGeocodeRequest.current;
    const coordinateFallback = point =>
      'Точка на карте (' + point.latitude.toFixed(5) + ', ' + point.longitude.toFixed(5) + ')';
    const clean = value => String(value || '').trim().replace(/\s+/g, ' ');
    const uniqueAddress = parts => [...new Set(parts.map(clean).filter(Boolean))].join(', ');
    const isUsefulAddress = value => Boolean(value) && !/^(unknown|неизвестно|мое местоположение|my location)$/i.test(value);

    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        if (requestId === pickupGeocodeRequest.current) {
          setPickupText('Укажите адрес подачи вручную');
          if (!silent) Alert.alert('Нужен доступ к геолокации', 'Разреши LadyGo определять место подачи или введи адрес вручную.');
        }
        return null;
      }

      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
        mayShowUserSettingsDialog: true
      });
      const point = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
      setPickup(point);
      setPickupText('Определяем адрес…');

      let resolvedAddress = '';
      // 1. Native Android/iOS reverse geocoder.
      try {
        const nativeResults = await Location.reverseGeocodeAsync(point);
        const p = nativeResults?.[0] || {};
        const street = uniqueAddress([
          p.street || p.name,
          p.streetNumber
        ]);
        const locality = p.city || p.district || p.subregion || p.region;
        resolvedAddress = uniqueAddress([street, locality]);
      } catch (error) {
        console.warn('LadyGo native reverse geocoding failed:', error?.message);
      }

      // 2. Photon fallback; native geocoding is unavailable on some devices/networks.
      if (!isUsefulAddress(resolvedAddress)) {
        try {
          const url = 'https://photon.komoot.io/reverse?lat=' + point.latitude +
            '&lon=' + point.longitude + '&lang=ru';
          const response = await fetch(url);
          if (response.ok) {
            const p = (await response.json())?.features?.[0]?.properties || {};
            const street = uniqueAddress([p.street || p.name, p.housenumber]);
            const locality = p.city || p.town || p.village || p.suburb || p.district;
            resolvedAddress = uniqueAddress([street, locality]);
          }
        } catch (error) {
          console.warn('LadyGo Photon reverse geocoding failed:', error?.message);
        }
      }

      // 3. OpenStreetMap fallback gives a second independent reverse-geocoding source.
      if (!isUsefulAddress(resolvedAddress)) {
        try {
          const url = 'https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&accept-language=ru&lat=' +
            point.latitude + '&lon=' + point.longitude;
          const response = await fetch(url, { headers: { 'Accept': 'application/json' } });
          if (response.ok) {
            const address = (await response.json())?.address || {};
            const street = uniqueAddress([
              address.road || address.pedestrian || address.residential || address.footway,
              address.house_number
            ]);
            const locality = address.city || address.town || address.village ||
              address.municipality || address.suburb || address.city_district ||
              address.county || address.state;
            resolvedAddress = uniqueAddress([street, locality]);
          }
        } catch (error) {
          console.warn('LadyGo OSM reverse geocoding failed:', error?.message);
        }
      }

      if (!isUsefulAddress(resolvedAddress)) resolvedAddress = coordinateFallback(point);
      if (requestId === pickupGeocodeRequest.current) setPickupText(resolvedAddress);
      return point;
    } catch (error) {
      if (requestId === pickupGeocodeRequest.current) {
        setPickupText('Адрес не определён — выберите точку на карте');
      }
      if (!silent) Alert.alert('Не удалось определить место', 'Проверь геолокацию и подключение к интернету или введи адрес вручную.');
      console.warn('LadyGo pickup location failed:', error?.message);
      return null;
    }
  };

  useEffect(() => {
    if (!session?.user?.id || autoLocateStarted.current) return;
    autoLocateStarted.current = true;
    locate({ silent: true });
  }, [session?.user?.id]);

  const pickDestinationOnMap = async point => {
    if (!point) { setPickingDestination(true); return; }
    setPickingDestination(false);
    setDestination(point);
    setDestinationText('Выбранная точка');
    try {
      const response = await fetch('https://photon.komoot.io/reverse?lat=' + point.latitude + '&lon=' + point.longitude + '&lang=ru');
      const data = await response.json();
      const feature = data?.features?.[0];
      const p = feature?.properties || {};
      const label = [p.name, p.housenumber, p.street, p.city || p.town || p.village]
        .filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(', ');
      if (label) setDestinationText(label);
    } catch (_) {
      setDestinationText(point.latitude.toFixed(5) + ', ' + point.longitude.toFixed(5));
    }
  };

  const chooseSuggestion = async item => {
    const point = { latitude: item.latitude, longitude: item.longitude };
    if (searchField === 'pickup') { setPickup(point); setPickupText(item.label); }
    else { setDestination(point); setDestinationText(item.label); }
    setSuggestions([]); setSearchField(''); setQuery(''); Keyboard.dismiss();
  };

  const chooseSavedPlace = place => {
    const latitude = Number(place.latitude);
    const longitude = Number(place.longitude);
    if (place.latitude == null || place.longitude == null ||
        !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
        latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      return Alert.alert('Адрес без координат', 'Открой адрес на карте и сохрани его заново, чтобы использовать в маршруте.');
    }
    chooseSuggestion({
      id: place.id,
      latitude,
      longitude,
      label: place.address,
      detail: place.label
    });
  };

  const saveCurrentPlace = async () => {
    const source = pendingSavePlace === 'pickup'
      ? { point: pickup, address: pickupText }
      : { point: destination, address: destinationText };
    const label = savedPlaceLabel.trim().slice(0, 40);
    if (!session?.user?.id || !supabase) return;
    const latitude = Number(source.point?.latitude);
    const longitude = Number(source.point?.longitude);
    if (!source.point || !source.address || ['Моё местоположение', 'Определяем адрес…'].includes(source.address) ||
        !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
        latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180 || !label) {
      return Alert.alert('Не удалось сохранить адрес', 'Проверь выбранную точку и название адреса.');
    }
    const existing = savedPlaces.find(place => place.label.trim().toLowerCase() === label.toLowerCase());
    if (!existing && savedPlaces.length >= 30) {
      return Alert.alert('Лимит избранного', 'Можно сохранить не более 30 адресов. Удали ненужный адрес и попробуй снова.');
    }
    setSavedPlaceSaving(true);
    try {
      const payload = {
        label,
        address: source.address.trim(),
        latitude,
        longitude
      };
      const result = existing
        ? await supabase.from('saved_places').update(payload)
            .eq('id', existing.id).eq('user_id', session.user.id)
            .select('id,label,address,latitude,longitude,created_at').single()
        : await supabase.from('saved_places').insert({ ...payload, user_id: session.user.id })
            .select('id,label,address,latitude,longitude,created_at').single();
      if (result.error) throw result.error;
      setSavedPlaces(current => existing
        ? current.map(place => place.id === existing.id ? result.data : place)
        : [result.data, ...current]);
      setSavedPlaceDrafts(current => ({ ...current, [result.data.id]: result.data.label }));
      setPendingSavePlace('');
      setSavedPlaceLabel('');
      Alert.alert('Адрес сохранён', 'Он появится в избранном при выборе точки маршрута.');
    } catch (error) {
      Alert.alert('Не удалось сохранить адрес', translateError(error));
    } finally {
      setSavedPlaceSaving(false);
    }
  };

  const saveSavedPlaceLabel = async place => {
    const label = String(savedPlaceDrafts[place.id] ?? place.label).trim().slice(0, 40);
    if (!label) return Alert.alert('Название не заполнено', 'Укажи название избранного адреса.');
    try {
      const { data, error } = await supabase.from('saved_places')
        .update({ label })
        .eq('id', place.id).eq('user_id', session.user.id)
        .select('id,label,address,latitude,longitude,created_at').single();
      if (error) throw error;
      setSavedPlaces(current => current.map(item => item.id === place.id ? data : item));
      setSavedPlaceDrafts(current => ({ ...current, [place.id]: data.label }));
    } catch (error) {
      Alert.alert('Не удалось переименовать адрес', translateError(error));
    }
  };

  const deleteSavedPlace = place => {
    Alert.alert('Удалить избранный адрес?', place.address, [
      { text: 'Оставить', style: 'cancel' },
      { text: 'Удалить', style: 'destructive', onPress: async () => {
        const { error } = await supabase.from('saved_places')
          .delete().eq('id', place.id).eq('user_id', session.user.id);
        if (error) return Alert.alert('Не удалось удалить адрес', translateError(error));
        setSavedPlaces(current => current.filter(item => item.id !== place.id));
        setSavedPlaceDrafts(current => { const next = { ...current }; delete next[place.id]; return next; });
      }}
    ]);
  };

  useEffect(() => {
    let alive = true;
    const getQuote = async () => {
      if (!pickup || !destination || !supabase) {
        setQuote(null);
        setQuoteError('');
        setRoute([]);
        setRouteInfo(null);
        return;
      }
      setQuote(null);
      setQuoteError('');
      setRoute([]);
      setRouteInfo(null);
      try {
        const { data, error } = await supabase.functions.invoke('pricing-service', {
          body: { action: 'quote', tariff_id: tariff, points: [pickup, destination], options: [] }
        });
        if (error) throw error;
        if (!alive || !data?.price_token) {
          if (alive) setQuoteError(data?.error || 'Не удалось рассчитать маршрут.');
          return;
        }
        setQuote(data);
        const estimated = data.route_estimated === true || data.breakdown?.route_estimated === true;
        const km = Number(data.breakdown?.route_km);
        const minutes = Number(data.breakdown?.route_min);
        if (!estimated && Array.isArray(data.route_points) && data.route_points.length >= 2) {
          const points = data.route_points.map(point => ({
            latitude: Number(point.latitude),
            longitude: Number(point.longitude)
          })).filter(point => Number.isFinite(point.latitude) && Number.isFinite(point.longitude));
          if (points.length >= 2) setRoute(points);
        }
        if (!estimated && Number.isFinite(km) && km > 0 && Number.isFinite(minutes) && minutes > 0) {
          setRouteInfo({ km: km.toFixed(1), minutes });
        } else if (estimated) {
          setQuoteError('Не удалось получить точный автомобильный маршрут. Заказ по приблизительной цене недоступен.');
        }
      } catch (error) {
        console.warn('LadyGo server route quote failed:', error?.message || error);
        if (alive) {
          setQuote(null);
          setRoute([]);
          setRouteInfo(null);
          setQuoteError(translateError(error));
        }
      }
    };
    getQuote();
    return () => { alive = false; };
  }, [pickup, destination, tariff, quoteRefresh]);

  const createOrder = async () => {
    if (!session?.user?.id || !supabase) return;
    if (!pickup || !destination) {
      return Alert.alert('Укажи маршрут', 'Выбери оба адреса и дождись серверного расчёта маршрута.');
    }
    if (quote?.route_estimated === true || quote?.breakdown?.route_estimated === true) {
      return Alert.alert('Точный маршрут недоступен', 'Заказ не отправлен: система не смогла подтвердить автомобильный маршрут и точную стоимость. Попробуй позже.');
    }
    if (!pickupText || pickupText === 'Моё местоположение' || pickupText === 'Определяем адрес…') {
      return Alert.alert('Адрес подачи ещё определяется', 'Подожди завершения определения адреса или введи адрес подачи вручную.');
    }
    if (activeOrder && ['new','accepted','arrived','in_progress'].includes(activeOrder.status)) {
      setTab('orders');
      return Alert.alert('У тебя уже есть активный заказ', 'Сначала заверши или отмени текущую поездку.');
    }
    const amount = Number(quote?.amount_rub || quote?.price_rub);
    if (!quote?.price_token || !Number.isFinite(amount) || amount <= 0) {
      return Alert.alert('Не удалось рассчитать стоимость', 'Проверь маршрут и тариф. Заказ без рассчитанной стоимости не будет отправлен.');
    }
    setBusy(true);
    try {
      // Create through the pricing service: it validates the quote owner,
      // expiry, tariff and exact route, then creates the order atomically.
      // Direct inserts here could bypass quote consumption and desync prices.
      const { data: result, error } = await supabase.functions.invoke('pricing-service', {
        body: {
          action: 'create_order',
          price_token: quote.price_token,
          pickup_lat: Number(pickup.latitude),
          pickup_lng: Number(pickup.longitude),
          destination_lat: Number(destination.latitude),
          destination_lng: Number(destination.longitude),
          pickup_address: pickupText,
          destination_address: destinationText,
          payment_method: payment
        }
      });
      if (error) throw error;
      if (!result?.order?.id) throw new Error(result?.error || 'Заказ не подтверждён сервером.');
      const data = result.order;
      setActiveOrder(data);
      setTab('orders');
      await loadOrders();
      Alert.alert('Заказ отправлен', 'LadyGo ищет ближайшего свободного водителя. Когда водитель примет заказ, его имя, автомобиль и геопозиция появятся здесь.');
    } catch (error) {
      const message = String(error?.message || '');
      if (/orders_one_active_per_passenger|duplicate key|unique constraint/i.test(message)) {
        await loadOrders();
        setTab('orders');
        Alert.alert('У тебя уже есть активный заказ', 'Открой «Мои поездки», чтобы посмотреть его статус.');
      } else {
        Alert.alert('Не удалось отправить заказ', translateError(error));
      }
    } finally { setBusy(false); }
  };

  const signOut = async () => { await supabase.auth.signOut(); setTab('ride'); setAuthMode('phone'); setPhoneDigitsInput(''); setEmail(''); };
  const cancelOrder = async order => {
    if (!order?.id || !session?.user?.id || busy) return;
    Alert.alert('Отменить поездку?', 'Заказ будет отменён. Если водитель уже назначен, он получит обновлённый статус.', [
      { text: 'Назад', style: 'cancel' },
      { text: 'Отменить поездку', style: 'destructive', onPress: async () => {
        setBusy(true);
        try {
          const { data, error } = await supabase.rpc('ladygo_cancel_my_order', { p_order_id: order.id });
          if (error) throw error;
          const cancelled = data && !Array.isArray(data) ? data : { ...order, status: 'cancelled' };
          setActiveOrder(current => current?.id === order.id ? null : current);
          setOrders(current => [cancelled, ...current.filter(item => item.id !== order.id)]);
          await loadOrders();
          Alert.alert('Поездка отменена', 'Заказ больше не активен.');
        } catch (e) {
          Alert.alert('Не удалось отменить поездку', translateError(e));
          await loadOrders();
        } finally { setBusy(false); }
      }}
    ]);
  };

  const loadTripMessages = useCallback(async orderId => {
    if (!orderId || !session?.user?.id || !supabase) return;
    const { data, error } = await supabase.from('trip_messages')
      .select('id,order_id,sender_id,message,created_at')
      .eq('order_id', orderId)
      .order('created_at', { ascending: true })
      .limit(100);
    if (error) {
      console.warn('LadyGo trip chat load failed:', error.message);
      return;
    }
    setChatMessages(data || []);
  }, [session?.user?.id]);

  const activeDriverChatOrder = profile?.role === 'driver'
    ? driverOrders.find(order => order.driver_id === session?.user?.id && ['accepted','arrived','in_progress'].includes(order.status))
    : null;
  const chatOrder = profile?.role === 'driver' ? activeDriverChatOrder : activeOrder;

  useEffect(() => {
    if (!chatOrder?.id || !session?.user?.id || !supabase ||
        !['accepted','arrived','in_progress'].includes(chatOrder.status)) {
      setChatMessages([]);
      setChatExpanded(false);
      return;
    }
    let alive = true;
    const refresh = async () => {
      const { data, error } = await supabase.from('trip_messages')
        .select('id,order_id,sender_id,message,created_at')
        .eq('order_id', chatOrder.id)
        .order('created_at', { ascending: true })
        .limit(100);
      if (error) {
        console.warn('LadyGo trip chat refresh failed:', error.message);
        return;
      }
      if (alive) setChatMessages(data || []);
    };
    refresh();
    const channel = supabase.channel('ladygo-trip-chat-' + chatOrder.id)
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'trip_messages',
        filter: 'order_id=eq.' + chatOrder.id
      }, refresh)
      .subscribe();
    const poll = setInterval(refresh, 12000);
    return () => {
      alive = false;
      clearInterval(poll);
      supabase.removeChannel(channel);
    };
  }, [chatOrder?.id, chatOrder?.status, session?.user?.id]);

  const sendTripMessage = async () => {
    const message = chatDraft.trim();
    if (!message || message.length > 2000 || !chatOrder?.id || !session?.user?.id || chatSending) return;
    setChatSending(true);
    try {
      const { error } = await supabase.from('trip_messages').insert({
        order_id: chatOrder.id,
        sender_id: session.user.id,
        message
      });
      if (error) throw error;
      setChatDraft('');
      await loadTripMessages(chatOrder.id);
    } catch (error) {
      Alert.alert('Не удалось отправить сообщение', translateError(error));
    } finally {
      setChatSending(false);
    }
  };

  const renderTripChat = () => {
    if (!chatOrder?.id || !['accepted','arrived','in_progress'].includes(chatOrder.status)) return null;
    return <View style={{ marginTop: 12, padding: 12, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: P.line, gap: 10 }}>
      <TouchableOpacity
        onPress={() => setChatExpanded(value => !value)}
        accessibilityRole="button"
        accessibilityLabel={chatExpanded ? 'Свернуть чат поездки' : 'Открыть чат поездки'}
        style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
      >
        <View style={{ flex: 1 }}>
          <Text style={{ color: P.ink, fontSize: 15, fontWeight: '900' }}>Чат поездки</Text>
          <Text style={{ color: P.muted, fontSize: 11 }}>Связь с {profile?.role === 'driver' ? 'пассажиром' : 'водителем'}</Text>
        </View>
        <Text style={{ color: P.green, fontWeight: '900' }}>{chatExpanded ? 'Свернуть ▲' : 'Открыть чат ▼'}</Text>
      </TouchableOpacity>
      {chatExpanded && <>
        <ScrollView style={{ maxHeight: 210 }} contentContainerStyle={{ gap: 8 }} nestedScrollEnabled keyboardShouldPersistTaps="handled">
          {chatMessages.length === 0
            ? <Text style={{ color: P.muted, fontSize: 12, paddingVertical: 10 }}>Сообщений пока нет. Напишите участнику поездки.</Text>
            : chatMessages.map(item => {
              const own = item.sender_id === session?.user?.id;
              return <View key={item.id} style={{
                alignSelf: own ? 'flex-end' : 'flex-start',
                maxWidth: '88%', paddingHorizontal: 11, paddingVertical: 8,
                borderRadius: 13, backgroundColor: own ? '#E6F5EC' : '#F3F5F3',
                borderWidth: 1, borderColor: own ? '#C8E8D4' : P.line
              }}>
                <Text style={{ color: P.ink, fontSize: 13 }}>{item.message}</Text>
                <Text style={{ color: P.muted, fontSize: 9, marginTop: 4 }}>
                  {own ? 'Вы' : profile?.role === 'driver' ? 'Пассажир' : 'Водитель'}
                  {item.created_at ? ' · ' + new Date(item.created_at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : ''}
                </Text>
              </View>;
            })}
        </ScrollView>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
          <TextInput
            value={chatDraft}
            onChangeText={setChatDraft}
            placeholder={profile?.role === 'driver' ? 'Сообщение пассажиру…' : 'Сообщение водителю…'}
            multiline
            maxLength={2000}
            style={{ flex: 1, minHeight: 44, maxHeight: 96, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12, borderWidth: 1, borderColor: P.line, color: P.ink, backgroundColor: '#FFFFFF', textAlignVertical: 'center' }}
          />
          <TouchableOpacity
            onPress={sendTripMessage}
            disabled={!chatDraft.trim() || chatSending}
            accessibilityRole="button"
            accessibilityLabel="Отправить сообщение"
            style={{ minWidth: 48, minHeight: 48, borderRadius: 13, backgroundColor: !chatDraft.trim() || chatSending ? '#A7C9B4' : P.green, alignItems: 'center', justifyContent: 'center' }}
          >
            {chatSending ? <ActivityIndicator color="#FFFFFF" /> : <Text style={{ color: '#FFFFFF', fontSize: 19, fontWeight: '900' }}>➤</Text>}
          </TouchableOpacity>
        </View>
      </>}
    </View>;
  };

  // Only the server-issued quote is authoritative. Never show a separate
  // client-side preview formula as if it were the tariff price.
  const quotedFare = Number(quote?.amount_rub || quote?.price_rub || 0);
  const quoteEstimated = quote?.route_estimated === true || quote?.breakdown?.route_estimated === true;
  const quoteReady = Boolean(quote?.price_token && Number.isFinite(quotedFare) && quotedFare > 0 && !quoteEstimated);
  const authoritativeKm = Number(quote?.breakdown?.route_km) || Number(routeInfo?.km) || 0;
  const authoritativeMinutes = Number(quote?.breakdown?.route_min) || Number(routeInfo?.minutes) || 0;
  const arrivalLabel = authoritativeMinutes ? new Date(Date.now() + authoritativeMinutes * 60000).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : '';

  if (boot) return <View style={st.loading}><ActivityIndicator size="large" color={P.green}/><Text style={st.muted}>Загружаем LadyGo…</Text></View>;
  if (!session) return <SafeAreaView style={st.auth}><StatusBar barStyle="dark-content" backgroundColor={P.white}/>
    <View style={st.authLogo}><Text style={st.logo}>LadyGo</Text><Text style={st.tagline}>Поездки с заботой</Text></View>
    <View style={st.authCard}><Text style={st.heading}>{register ? 'Создать аккаунт' : 'С возвращением'}</Text>
      {authMode === 'phone' || register ? <View style={{ gap: 7 }}>
        <Text style={{ color: P.muted, fontSize: 12, fontWeight: '700' }}>Введите номер телефона</Text>
        <View style={{ minHeight: 54, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: P.line, borderRadius: 14, backgroundColor: '#FFFFFF', paddingHorizontal: 14, gap: 12 }}>
          <Text style={{ color: P.ink, fontSize: 17, fontWeight: '900' }}>+7</Text>
          <View style={{ width: 1, height: 26, backgroundColor: P.line }}/>
          <TextInput
            value={phoneDigitsInput}
            onChangeText={value => setPhoneDigitsInput(normalizeRussianNationalPhone(value))}
            placeholder="(900) 000-00-00"
            placeholderTextColor="#9AA19B"
            keyboardType="phone-pad"
            textContentType="telephoneNumber"
            autoComplete="tel-national"
            maxLength={24}
            style={{ flex: 1, minHeight: 52, color: P.ink, fontSize: 16, paddingVertical: 8 }}
          />
        </View>
      </View> : <TextInput style={st.authInput} value={email} onChangeText={setEmail} placeholder="Электронная почта" placeholderTextColor="#9AA19B" autoCapitalize="none" keyboardType="email-address" textContentType="emailAddress"/>}
      <TextInput style={st.authInput} value={password} onChangeText={setPassword} placeholder="Пароль" secureTextEntry/>
      <TouchableOpacity style={st.primaryBtn} onPress={signIn} disabled={busy}>{busy ? <ActivityIndicator color="#fff"/> : <Text style={st.primaryText}>{register ? 'Зарегистрироваться' : 'Войти'}</Text>}</TouchableOpacity>
      {!register && <TouchableOpacity onPress={() => { setAuthMode(mode => mode === 'phone' ? 'email' : 'phone'); setEmail(''); Keyboard.dismiss(); }}><Text style={st.switchText}>{authMode === 'phone' ? 'Войти по email' : 'Войти по номеру телефона'}</Text></TouchableOpacity>}
      <TouchableOpacity onPress={() => { setRegister(value => !value); setAuthMode('phone'); Keyboard.dismiss(); }}><Text style={st.switchText}>{register ? 'Уже есть аккаунт? Войти' : 'Создать новый аккаунт'}</Text></TouchableOpacity>
    </View>
    <Text style={st.footnote}>Создано независимым автором · tg: @acyma</Text>
  </SafeAreaView>;

  if (searchField) return <SafeAreaView style={st.searchScreen}>
    <View style={st.searchTop}><TouchableOpacity onPress={() => { setSearchField(''); setSuggestions([]); Keyboard.dismiss(); }}><Text style={st.back}>‹</Text></TouchableOpacity>
      <TextInput autoFocus value={query} onChangeText={setQuery} placeholder={searchField === 'pickup' ? 'Откуда поедем?' : 'Куда поедем?'} style={st.searchInput}/>
      <TouchableOpacity onPress={() => setQuery('')}><Text style={st.clear}>×</Text></TouchableOpacity>
    </View>
    {searching && <ActivityIndicator color={P.green} style={{ marginTop: 20 }}/>}
    <ScrollView keyboardShouldPersistTaps="handled">
      {savedPlacesLoading && <ActivityIndicator color={P.green} style={{ marginTop: 12 }}/>}
      {savedPlaces.length > 0 && <View style={{ padding: 14, gap: 10 }}>
        <Text style={st.sectionTitle}>Избранные адреса</Text>
        {savedPlaces.map(place => <View key={place.id} style={{ backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: P.line, borderRadius: 14, padding: 11, gap: 8 }}>
          <TouchableOpacity onPress={() => chooseSavedPlace(place)} accessibilityRole="button" style={{ minHeight: 48, justifyContent: 'center' }}>
            <Text style={{ color: P.ink, fontWeight: '900', fontSize: 13 }}>{place.label}</Text>
            <Text style={{ color: P.muted, fontSize: 11, marginTop: 3 }}>{place.address}</Text>
          </TouchableOpacity>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <TextInput
              value={savedPlaceDrafts[place.id] ?? place.label}
              onChangeText={value => setSavedPlaceDrafts(current => ({ ...current, [place.id]: value }))}
              placeholder="Название адреса"
              maxLength={40}
              style={{ flex: 1, minHeight: 48, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1, borderColor: P.line, color: P.ink, fontSize: 12 }}
            />
            <TouchableOpacity onPress={() => saveSavedPlaceLabel(place)} accessibilityRole="button" style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 8 }}>
              <Text style={{ color: P.green, fontWeight: '900', fontSize: 11 }}>Сохранить</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => deleteSavedPlace(place)} accessibilityRole="button" style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 5 }}>
              <Text style={{ color: P.muted, fontWeight: '800', fontSize: 11 }}>Удалить</Text>
            </TouchableOpacity>
          </View>
        </View>)}
      </View>}
      {suggestions.map(item => <TouchableOpacity key={item.id} style={st.suggestion} onPress={() => chooseSuggestion(item)}>
        <View style={st.suggestionIcon}><Text>⌖</Text></View><View style={{ flex: 1 }}><Text style={st.suggestionTitle}>{item.label}</Text><Text style={st.suggestionSub}>{item.detail || 'Кисловодск'}</Text></View>
      </TouchableOpacity>)}
      {!searching && query.length > 1 && suggestions.length === 0 && <Text style={st.empty}>Не получилось найти адрес. Проверь написание или попробуй указать улицу и номер дома.</Text>}
    </ScrollView>
  </SafeAreaView>;

  return <SafeAreaView style={st.screen}><StatusBar barStyle="dark-content" backgroundColor={P.white}/>
    <View style={[st.topbar, (profile?.role === 'driver' || profile?.role === 'admin') && st.topbarWithMode, tab === 'ride' && st.topbarOverlay]}><View style={st.brandBlock}><Image source={require('../icon.png')} style={st.topLogo} resizeMode="contain"/><View><Text style={st.logoSmall}>LadyGo</Text><Text style={st.topSub}>Поездки с заботой</Text></View></View>
      {profile?.role === 'driver' && <View style={st.modeSwitch}>
        <TouchableOpacity onPress={() => setTab('ride')} style={[st.modeOption, tab !== 'driver' && st.modeOptionActive]}><View style={{flexDirection:'row',alignItems:'center',gap:5}}><LineIcon name="pin" size={16} color={tab !== 'driver' ? P.white : P.green}/><Text style={[st.modeText, tab !== 'driver' && st.modeTextActive]}>Пассажир</Text></View></TouchableOpacity>
        <TouchableOpacity onPress={() => { setTab('driver'); loadDriverOrders(); }} style={[st.modeOption, tab === 'driver' && st.modeOptionActive]}><View style={{flexDirection:'row',alignItems:'center',gap:5}}><LineIcon name="car" size={17} color={tab === 'driver' ? P.white : P.green}/><Text style={[st.modeText, tab === 'driver' && st.modeTextActive]}>Водитель</Text></View></TouchableOpacity>
      </View>}
      {profile?.role === 'admin' && <TouchableOpacity style={[st.adminTopButton, tab === 'admin' && st.adminTopButtonActive]} onPress={() => { setTab('admin'); loadAdminOrders(); loadAdminApplications(); loadAdminDrivers(); loadAdminTickets(); loadAdminAccounts(); }}>
        <View style={{flexDirection:'row',alignItems:'center',gap:5}}><LineIcon name="gear" size={16} color={tab === 'admin' ? P.white : P.green}/><Text style={[st.adminTopButtonText, tab === 'admin' && st.adminTopButtonTextActive]}>Админ</Text></View>
      </TouchableOpacity>}
      <View style={st.headerActions}><TouchableOpacity style={st.headerAction} onPress={() => { setTab('notifications'); loadNotifications(); }} accessibilityRole="button" accessibilityLabel="Уведомления"><LineIcon name="bell" size={23}/></TouchableOpacity><TouchableOpacity style={st.headerAction} onPress={() => setTab('profile')} accessibilityRole="button" accessibilityLabel="Профиль"><LineIcon name="user" size={23}/></TouchableOpacity></View>
    </View>
    {tab === 'ride' && <View style={{ flex: 1 }}>
      <MapPanel pickup={pickup} destination={destination} route={route} onLocate={locate} onPickDestination={pickDestinationOnMap} pickingDestination={pickingDestination} mapHeight={mapHeight}/>
      <ScrollView style={st.sheet} contentContainerStyle={st.sheetContent} keyboardShouldPersistTaps="handled">
        <View {...mapPanResponder.panHandlers} accessibilityRole="button" accessibilityLabel="Потяните вверх или вниз, чтобы изменить размер карты" style={st.sheetHandleWrap}><View style={st.sheetHandle}/></View>
        <TouchableOpacity activeOpacity={0.8} onPress={() => { setSearchField('pickup'); setQuery(''); }}><Field label="Откуда" value={pickupText} placeholder="Текущее местоположение" icon="pickup"/></TouchableOpacity>
        <TouchableOpacity activeOpacity={0.8} onPress={() => { setSearchField('destination'); setQuery(''); }}><Field label="Куда" value={destinationText} placeholder="Куда поедем?" icon="pin"/></TouchableOpacity>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 2 }}>
          <TouchableOpacity
            disabled={!pickup}
            onPress={() => { setPendingSavePlace('pickup'); setSavedPlaceLabel('Дом'); }}
            style={{ flex: 1, minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: P.line, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', opacity: pickup ? 1 : 0.45 }}
          ><Text style={{ color: P.green, fontWeight: '800', fontSize: 11 }}>☆ Сохранить подачу</Text></TouchableOpacity>
          <TouchableOpacity
            disabled={!destination}
            onPress={() => { setPendingSavePlace('destination'); setSavedPlaceLabel('Работа'); }}
            style={{ flex: 1, minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: P.line, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', opacity: destination ? 1 : 0.45 }}
          ><Text style={{ color: P.green, fontWeight: '800', fontSize: 11 }}>☆ Сохранить адрес</Text></TouchableOpacity>
        </View>
        {pendingSavePlace && <View style={{ padding: 12, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: P.line, gap: 8 }}>
          <Text style={{ color: P.ink, fontWeight: '900', fontSize: 13 }}>Название избранного адреса</Text>
          <TextInput value={savedPlaceLabel} onChangeText={setSavedPlaceLabel} placeholder="Например, Дом или Работа" maxLength={40} style={st.phoneInput}/>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity onPress={saveCurrentPlace} disabled={savedPlaceSaving} style={{ flex: 1, minHeight: 48, borderRadius: 12, backgroundColor: P.green, alignItems: 'center', justifyContent: 'center' }}>
              {savedPlaceSaving ? <ActivityIndicator color="#FFFFFF"/> : <Text style={{ color: '#FFFFFF', fontWeight: '900' }}>Сохранить</Text>}
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setPendingSavePlace('')} style={{ minHeight: 48, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: P.line, justifyContent: 'center' }}>
              <Text style={{ color: P.ink, fontWeight: '800' }}>Отмена</Text>
            </TouchableOpacity>
          </View>
        </View>}
        {routeInfo && !quoteEstimated && <View style={st.routeMeta}><Text style={st.routeMetaText}>{(authoritativeKm || Number(routeInfo.km)).toFixed(1)} км · В пути около {Math.round(authoritativeMinutes || Number(routeInfo.minutes))} мин · Прибытие ~ {arrivalLabel}</Text></View>}
        {!!quoteError && <View style={{ padding: 11, borderRadius: 13, backgroundColor: '#FFF8E8', borderWidth: 1, borderColor: '#E8D8B5', gap: 8 }}><Text style={{ color: P.ink, fontSize: 12 }}>{quoteError}</Text><TouchableOpacity onPress={() => setQuoteRefresh(value => value + 1)} accessibilityRole="button" style={{ minHeight: 48, borderRadius: 11, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: P.line, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: P.green, fontWeight: '900' }}>Повторить расчёт</Text></TouchableOpacity></View>}
        <View style={st.tariffs}>{TARIFFS.map(t => <TouchableOpacity key={t.id} onPress={() => setTariff(t.id)} style={[st.tariff, tariff === t.id && st.tariffSelected]}>
          <View style={st.tariffIcon}><LineIcon name={t.icon} size={27} color={P.green}/></View><Text style={st.tariffName}>{t.name}</Text>{tariff === t.id ? <Text style={st.tariffPrice}>{quoteEstimated ? 'Точный маршрут недоступен' : quoteReady ? fmt(quotedFare) : quoteError ? 'Ошибка расчёта' : 'Расчёт…'}</Text> : null}
        </TouchableOpacity>)}</View>
        <View style={st.networkHint}><LineIcon name="support" size={22}/><Text style={st.networkHintText}>LadyGo работает без VPN. Для загрузки карты разрешите доступ к геолокации и проверьте подключение к интернету.</Text></View>
        <TouchableOpacity style={[st.primaryBtn, (!pickup || !destination || !quoteReady || busy) && st.disabled]} onPress={() => quoteExpanded ? createOrder() : setQuoteExpanded(true)} disabled={!pickup || !destination || !quoteReady || busy}>
          {busy ? <ActivityIndicator color="#fff"/> : <Text style={st.primaryText}>{quoteEstimated ? 'Точный маршрут недоступен' : quoteError ? 'Повторить расчёт позже' : !quote?.price_token ? 'Рассчитываем стоимость…' : quoteExpanded ? 'Заказать поездку' : 'Рассчитать стоимость'}</Text>}
        </TouchableOpacity>
        {quoteExpanded && <>
          <View style={st.priceCard}><View style={{ flex: 1 }}><Text style={st.priceTitle}>Стоимость поездки</Text><Text style={st.priceHint}>{quoteEstimated ? 'Точный маршрут не подтверждён' : 'Серверный расчёт по автомобильному маршруту'}</Text></View><Text style={st.priceValue}>{quoteReady ? fmt(quotedFare) : 'Рассчитываем…'}</Text></View>
          <Text style={st.sectionTitle}>Способ оплаты</Text>
          <View style={st.payRow}><TouchableOpacity onPress={() => setPayment('cash')} style={[st.payOption, payment === 'cash' && st.paySelected]}><View style={st.payIcon}><LineIcon name="cash" size={22}/></View><Text style={st.payText}>Наличные</Text></TouchableOpacity><TouchableOpacity onPress={() => setPayment('transfer_to_driver')} style={[st.payOption, payment === 'transfer_to_driver' && st.paySelected]}><Text style={st.payIcon}>↗</Text><Text style={st.payText}>Перевод водителю</Text></TouchableOpacity></View>
          <TextInput style={st.phoneInput} value={phone} onChangeText={setPhone} placeholder="Телефон для связи (необязательно)" keyboardType="phone-pad"/>
        </>}
        <TouchableOpacity style={st.phoneOrderBtn} onPress={() => Linking.openURL('mailto:ladygosupport@gmail.com?subject=Поддержка%20LadyGo')}>
          <Text style={st.phoneOrderText}>✉  Написать в поддержку</Text>
        </TouchableOpacity>
        <Text style={st.footnote}>Создано независимым автором · tg: @acyma</Text>
      </ScrollView>
    </View>}
    {tab === 'orders' && <ScrollView contentContainerStyle={st.pageContent}>
      <Text style={st.pageTitle}>Мои поездки</Text>
      {activeOrder && <View style={[st.orderCard,{borderColor:P.green,borderWidth:1}]}>
        <View style={st.rowBetween}>
          <Text style={st.orderStatus}>{STATUS[activeOrder.status]||activeOrder.status}</Text>
          <Text style={st.orderDate}>{activeOrder.created_at?new Date(activeOrder.created_at).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}):''}</Text>
        </View>
        <Text style={st.orderAddress}>● {activeOrder.pickup_address}</Text>
        <Text style={st.orderAddress}>● {activeOrder.destination_address}</Text>
        <View style={{ gap: 9, paddingVertical: 7 }}>
          {TRIP_PROGRESS.map((step, index) => {
            const currentIndex = TRIP_PROGRESS.findIndex(item => item.status === activeOrder.status);
            const done = currentIndex >= index;
            return <View key={step.status} style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
              <Text style={{ color: done ? P.green : '#B8B8B8', fontSize: 16, fontWeight: '900' }}>{done ? '●' : '○'}</Text>
              <Text style={{ color: done ? P.ink : P.muted, fontSize: 12, fontWeight: done ? '800' : '500' }}>{step.label}</Text>
            </View>;
          })}
          <Text style={{ color: P.muted, fontSize: 10 }}>Статус поездки обновляется автоматически.</Text>
        </View>
        <View style={st.rowBetween}>
          <Text style={st.orderPrice}>{fmt(activeOrder.price_rub||activeOrder.estimated_price_rub||0)}</Text>
          {activeOrder.status==='new' ? <Text style={{color:P.green,fontWeight:'800'}}>Ищем водителя…</Text> : null}
        </View>
        {['new','accepted','arrived','in_progress'].includes(activeOrder.status) && <TouchableOpacity onPress={()=>cancelOrder(activeOrder)}><Text style={st.cancelText}>Отменить поездку</Text></TouchableOpacity>}
      </View>}
      {activeOrder?.driver_id && ['accepted','arrived','in_progress'].includes(activeOrder.status) && <>
        <Text style={st.heading}>{activeOrder.status==='arrived'?'Водитель на месте':activeOrder.status==='in_progress'?'Вы в пути':'Водитель едет к вам'}</Text>
        <MapPanel pickup={activeOrder.pickup_lat && activeOrder.pickup_lng ? { latitude: activeOrder.pickup_lat, longitude: activeOrder.pickup_lng } : null}
          destination={activeOrder.destination_lat && activeOrder.destination_lng ? { latitude: activeOrder.destination_lat, longitude: activeOrder.destination_lng } : null}
          route={[]} driverLocation={driverLocation} onLocate={async () => driverLocation} allowPickDestination={false}/>
        <View style={st.orderCard}>
          <View style={st.passengerDriverRow}>
            {driverVehicle?.driver_photo_signed_url ? <Image source={{ uri: driverVehicle.driver_photo_signed_url }} style={st.passengerDriverPhoto} /> : <View style={st.passengerDriverPlaceholder}><Text style={st.passengerDriverInitial}>{(driverVehicle?.display_name || 'В').slice(0,1).toUpperCase()}</Text></View>}
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={st.heading}>{driverVehicle?.display_name || 'Ваш водитель'}</Text>
              <Text style={st.passengerDriverRating}>★ {driverRatingStats[activeOrder.driver_id]?.average_rating ? Number(driverRatingStats[activeOrder.driver_id].average_rating).toFixed(1) : 'Новый'} · {driverRatingStats[activeOrder.driver_id]?.rating_count || 0} оценок</Text>
            </View>
          </View>
          {driverVehicle?.vehicle_photo_signed_url && <Image source={{ uri: driverVehicle.vehicle_photo_signed_url }} style={st.passengerVehiclePhoto} resizeMode="cover" />}
          <Text style={st.heading}>{[driverVehicle?.vehicle_color, driverVehicle?.vehicle_make, driverVehicle?.vehicle_model].filter(Boolean).join(' ') || 'Автомобиль водителя'}</Text>
          <Text style={st.orderAddress}>{driverVehicle?.vehicle_plate || 'Номер автомобиля не указан'}{driverVehicle?.vehicle_year ? ' · ' + driverVehicle.vehicle_year : ''}</Text>
          <Text style={st.muted}>{driverLocation ? (driverLocation.updated_at ? 'Местоположение обновлено в ' + new Date(driverLocation.updated_at).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}) : 'Геопозиция получена') : 'Ожидаем первую геопозицию автомобиля…'}</Text>
          {driverVehicle?.phone ? <TouchableOpacity onPress={() => Linking.openURL('tel:' + String(driverVehicle.phone).replace(/[^+0-9]/g,''))} style={st.primaryBtn}><Text style={st.primaryText}>Позвонить водителю</Text></TouchableOpacity> : null}
        </View>
        {renderTripChat()}
      </>}
      {!activeOrder && orders.length === 0 ? <View style={st.emptyCard}><Text style={st.emptyIcon}>⌁</Text><Text style={st.heading}>История поездок пока пуста</Text><Text style={st.muted}>Здесь появятся реальные завершённые и отменённые заказы.</Text><TouchableOpacity style={st.primaryBtn} onPress={() => setTab('ride')}><Text style={st.primaryText}>Заказать поездку</Text></TouchableOpacity></View> :
        orders.map(o => {
          const driverStats = o.driver_id ? driverRatingStats[o.driver_id] : null;
          const canRate = o.status === 'completed' && o.driver_id && !ratedOrderIds.includes(o.id);
          return <View key={o.id} style={st.orderCard}>
            <View style={st.rowBetween}><Text style={st.orderStatus}>{STATUS[o.status] || o.status}</Text><Text style={st.orderDate}>{new Date(o.created_at).toLocaleDateString('ru-RU')}</Text></View>
            <Text style={st.orderAddress}>● {o.pickup_address}</Text>
            <Text style={st.orderAddress}>● {o.destination_address}</Text>
            <View style={st.rowBetween}>
              <Text style={st.orderPrice}>{fmt(o.price_rub || o.estimated_price_rub || 0)}</Text>
              {o.status === 'new' && <TouchableOpacity onPress={() => cancelOrder(o)}><Text style={st.cancelText}>Отменить</Text></TouchableOpacity>}
            </View>
            {o.driver_id && o.status === 'completed' && <Text style={st.ratingSummary}>Оценка водителя: ★ {driverStats?.average_rating ? Number(driverStats.average_rating).toFixed(1) : '—'} {driverStats?.rating_count ? '(' + driverStats.rating_count + ')' : ''}</Text>}
            {canRate && <View style={st.rateBox}>
              <Text style={st.rateTitle}>Оцени поездку</Text>
              <View style={st.rateStars}>{[1,2,3,4,5].map(value => <TouchableOpacity key={value} onPress={() => { setRatingOrderId(o.id); setRatingValue(value); }}><Text style={[st.rateStar, (ratingOrderId === o.id && ratingValue >= value) && st.rateStarActive]}>★</Text></TouchableOpacity>)}</View>
              {ratingOrderId === o.id && ratingValue > 0 && <TouchableOpacity style={st.rateSubmit} onPress={() => submitDriverRating(o)} disabled={ratingSaving}><Text style={st.rateSubmitText}>{ratingSaving ? 'Сохраняем…' : 'Отправить оценку'}</Text></TouchableOpacity>}
            </View>}
            {o.status === 'completed' && ratedOrderIds.includes(o.id) && <Text style={st.ratingThanks}>✓ Спасибо, поездка оценена</Text>}
          </View>;
        })}
    </ScrollView>}
    {tab === 'admin' && profile?.role === 'admin' && <ScrollView contentContainerStyle={st.pageContent}>
      <View style={st.adminHero}>
        <View style={{flex:1}}>
          <Text style={st.adminEyebrow}>ПАНЕЛЬ УПРАВЛЕНИЯ LADYGO</Text>
          <Text style={st.pageTitle}>Администрирование</Text>
          <Text style={st.muted}>Заявки, водители и поездки — в одном месте</Text>
        </View>
        <TouchableOpacity style={st.adminRefresh} onPress={() => { loadAdminOrders(); loadAdminApplications(); loadAdminDrivers(); loadAdminTickets(); }}>
          {adminLoading ? <ActivityIndicator color={P.green}/> : <Text style={st.adminRefreshText}>↻</Text>}
        </TouchableOpacity>
      </View>
      <View style={st.adminStats}>
        <View style={st.adminStat}><Text style={st.adminStatValue}>{adminApplications.filter(x=>x.status==='pending').length}</Text><Text style={st.adminStatLabel}>Заявки на проверке</Text></View>
        <View style={st.adminStat}><Text style={st.adminStatValue}>{adminDrivers.filter(x=>x.is_on_line).length}</Text><Text style={st.adminStatLabel}>На линии сейчас</Text></View>
        <View style={st.adminStat}><Text style={st.adminStatValue}>{adminDrivers.filter(x=>x.freeze).length}</Text><Text style={st.adminStatLabel}>Заморожено</Text></View>
      </View>
      <View style={st.adminTabs}>
        {[
          ['applications','Заявки',adminApplications.filter(x=>x.status==='pending').length],
          ['drivers','Водители',adminDrivers.filter(x=>x.is_on_line).length + ' на линии'],
          ['orders','Заказы',adminOrders.length],
          ['support','Поддержка',adminTickets.filter(x=>x.status==='open').length],
          ...(profile?.is_super_admin ? [['admins','Администраторы',adminAccounts.length]] : [])
        ].map(([id,label,count])=><TouchableOpacity key={id} onPress={()=>setAdminSection(id)} style={[st.adminTab,adminSection===id&&st.adminTabActive]}>
          <Text style={[st.adminTabText,adminSection===id&&st.adminTabTextActive]}>{label} · {count}</Text>
        </TouchableOpacity>)}
      </View>
      {adminSection==='admins' && profile?.is_super_admin && <>
        <View style={st.rowBetween}><Text style={st.heading}>Управление администраторами</Text>{adminAccountsLoading&&<ActivityIndicator color={P.green}/>}</View>
        <Text style={st.muted}>Главный администратор назначает и снимает права. Максимум — 15 обычных администраторов. Пользователь должен сначала зарегистрироваться в LadyGo.</Text>
        <TextInput style={st.phoneInput} value={adminEmailDraft} onChangeText={setAdminEmailDraft} placeholder="Email зарегистрированного пользователя" autoCapitalize="none" keyboardType="email-address" maxLength={254}/>
        <TouchableOpacity style={st.adminApprove} onPress={()=>changeAdminAccess(adminEmailDraft.trim(),true)}><Text style={st.adminActionText}>Назначить администратором</Text></TouchableOpacity>
        {adminAccounts.map(item=><View key={item.user_id} style={st.adminApplicationCard}>
          <View style={st.rowBetween}><Text style={st.adminApplicantName}>{item.email || 'Аккаунт без email'}</Text><Text style={st.adminStatus}>{item.is_super_admin?'Главный':'Обычный'}</Text></View>
          {item.is_super_admin ? <Text style={st.muted}>Полные права управления. Снять их через панель нельзя.</Text> : <TouchableOpacity style={st.adminReject} onPress={()=>changeAdminAccess(item.email,false)}><Text style={st.adminRejectText}>Снять права администратора</Text></TouchableOpacity>}
        </View>)}
      </>}
      {adminSection==='applications' && <>
        <View style={st.rowBetween}><Text style={st.heading}>Заявки на подключение</Text>{adminLoading&&<ActivityIndicator color={P.green}/>}</View>
        {adminApplications.length===0 ? <View style={st.emptyCard}><Text style={st.emptyIcon}>▤</Text><Text style={st.heading}>Заявок пока нет</Text><Text style={st.muted}>Новые анкеты кандидатов появятся здесь.</Text></View> :
          adminApplications.map(item=><View key={item.id} style={st.adminApplicationCard}>
            <View style={st.rowBetween}><Text style={st.adminApplicantName}>{item.full_name||'Без имени'}</Text><Text style={[st.adminStatus,item.status==='pending'?st.adminStatusPending:item.status==='approved'?st.adminStatusApproved:st.adminStatusRejected]}>{item.status==='pending'?'На проверке':item.status==='approved'?'Одобрена':'Отклонена'}</Text></View>
            <Text style={st.adminDetail}>Стаж: {item.experience||'Не указан'}</Text>
            <Text style={st.adminDetail}>Автомобиль: {[item.vehicle_make,item.vehicle_model,item.vehicle_color].filter(Boolean).join(' ')||'Не указан'}</Text>
            <Text style={st.adminDetail}>Номер: {item.vehicle_plate||'Не указан'} {item.vehicle_year||''}</Text>
            {item.license_info ? <Text style={st.adminDetail}>Документы: {item.license_info}</Text>:null}
            <Text style={st.adminDate}>Подана: {new Date(item.created_at).toLocaleString('ru-RU')}</Text>
            <View style={st.adminPhotoRow}>
              {item.avatar_signed_url?<Image source={{uri:item.avatar_signed_url}} style={st.adminPhoto}/>:null}
              {item.vehicle_photo_signed_url?<Image source={{uri:item.vehicle_photo_signed_url}} style={st.adminCarPhoto}/>:null}
            </View>
            {item.status==='pending' && <View style={st.adminActionRow}>
              <TouchableOpacity style={st.adminApprove} onPress={()=>reviewDriverApplication(item,'approved')}><Text style={st.adminActionText}>✓ Одобрить</Text></TouchableOpacity>
              <TouchableOpacity style={st.adminReject} onPress={()=>reviewDriverApplication(item,'rejected')}><Text style={st.adminRejectText}>Отклонить</Text></TouchableOpacity>
            </View>}
            {(item.review_note||item.admin_note)&&<Text style={st.adminDate}>Комментарий: {item.review_note||item.admin_note}</Text>}
          </View>)}
      </>}
      {adminSection==='drivers' && <>
        <View style={st.rowBetween}><Text style={st.heading}>Водители и их смены</Text><Text style={st.muted}>{adminDrivers.filter(x=>x.is_on_line).length} на линии · {adminDrivers.length} всего</Text></View>
        <Text style={st.muted}>Статус линии обновляется по последнему сигналу приложения (не старше 90 секунд).</Text>
        {adminDrivers.length===0?<View style={st.emptyCard}><Text style={st.heading}>Водителей пока нет</Text></View>:adminDrivers.map(d=>{
          const driverTrips = adminOrders.filter(o => o.driver_id === d.driver_id);
          const expanded = adminSelectedDriverId === d.driver_id;
          return <View key={d.driver_id} style={st.adminApplicationCard}>
            <TouchableOpacity activeOpacity={0.8} onPress={()=>setAdminSelectedDriverId(expanded ? null : d.driver_id)}>
              <View style={st.rowBetween}>
                <Text style={st.adminApplicantName}>{d.display_name||'Водитель LadyGo'}</Text>
                <Text style={[st.adminStatus, d.freeze ? st.adminStatusRejected : d.is_on_line ? st.adminStatusApproved : st.adminStatusPending]}>{d.freeze ? 'Заморожен' : d.is_on_line ? 'На линии' : 'Не на линии'}</Text>
                <Text style={st.adminTabText}>{expanded ? 'Скрыть ▲' : 'История ▼'}</Text>
              </View>
              <Text style={st.adminDetail}>{[d.vehicle_color,d.vehicle_make,d.vehicle_model].filter(Boolean).join(' ')||'Автомобиль не заполнен'}</Text>
              <Text style={st.adminDetail}>{d.vehicle_plate||'Номер не указан'} {d.vehicle_year||''}</Text>
              {d.presence?.updated_at ? <Text style={st.adminDate}>Последний сигнал: {new Date(d.presence.updated_at).toLocaleString('ru-RU')}</Text> : <Text style={st.adminDate}>Ещё не выходил на линию</Text>}
              {d.freeze ? <Text style={[st.adminDetail,{color:'#9A5B00',fontWeight:'800'}]}>Причина: {d.freeze.reason} · До {new Date(d.freeze.expires_at).toLocaleString('ru-RU')}</Text> : null}
              <View style={[st.adminActionRow,{marginTop:8}]}>
                {d.freeze
                  ? <TouchableOpacity style={st.adminApprove} onPress={()=>unfreezeAdminDriver(d)}><Text style={st.adminActionText}>Разморозить</Text></TouchableOpacity>
                  : <TouchableOpacity style={st.adminReject} onPress={()=>freezeAdminDriver(d,24)}><Text style={st.adminRejectText}>Заморозить на 24 часа</Text></TouchableOpacity>}
              </View>
              <Text style={[st.adminDetail,{marginTop:6,fontWeight:'700',color:P.green}]}>Поездок: {driverTrips.length} · Нажмите, чтобы открыть историю</Text>
            </TouchableOpacity>
            {expanded && <View style={{marginTop:12,gap:10}}>
              {driverTrips.length===0 ? <Text style={st.muted}>У этого водителя пока нет назначенных поездок.</Text> : driverTrips.map(o=><View key={o.id} style={{backgroundColor:P.pale,borderRadius:12,padding:11,gap:5}}>
                <View style={st.rowBetween}>
                  <Text style={st.orderStatus}>{STATUS[o.status]||o.status}</Text>
                  <Text style={st.orderDate}>{o.created_at ? new Date(o.created_at).toLocaleString('ru-RU') : 'Дата не указана'}</Text>
                </View>
                <Text style={st.orderAddress}>● {o.pickup_address||'Место подачи не указано'}</Text>
                <Text style={st.orderAddress}>● {o.destination_address||'Назначение не указано'}</Text>
                <View style={st.rowBetween}>
                  <Text style={st.orderPrice}>{o.price_rub?fmt(o.price_rub):o.estimated_price_rub?fmt(o.estimated_price_rub):'Цена не указана'}</Text>
                  <Text style={st.muted}>ID: {String(o.id).slice(0,8)}</Text>
                </View>
              </View>)}
            </View>}
          </View>;
        })}
      </>}
      {adminSection==='support' && <>
        <View style={[st.rowBetween, { flexWrap: 'wrap', alignItems: 'flex-start', rowGap: 6 }]}><Text style={[st.heading, { flex: 1, minWidth: 0, flexShrink: 1 }]}>Обращения пользователей</Text><TouchableOpacity style={{ flexShrink: 0, paddingLeft: 8 }} onPress={loadAdminTickets}><Text style={st.refreshText}>Обновить</Text></TouchableOpacity></View>
        {adminTickets.length===0 ? <View style={st.emptyCard}><Text style={st.heading}>Обращений пока нет</Text></View> : adminTickets.map(ticket=><View key={ticket.id} style={st.adminApplicationCard}>
          <View style={st.rowBetween}><Text style={st.adminApplicantName}>{ticket.subject}</Text><Text style={[st.adminStatus,ticket.status==='open'?st.adminStatusPending:st.adminStatusApproved]}>{ticket.status==='open'?'Открыто':'Закрыто'}</Text></View>
          <Text style={st.adminDate}>{new Date(ticket.created_at).toLocaleString('ru-RU')} · ID {String(ticket.user_id).slice(0,8)}</Text>
          <Text style={st.adminDetail}>{ticket.message}</Text>
          <TextInput style={[st.phoneInput,{minHeight:72,textAlignVertical:'top'}]} value={adminReplyDrafts[ticket.id] ?? ticket.admin_reply ?? ''} onChangeText={value=>setAdminReplyDrafts(current=>({...current,[ticket.id]:value}))} placeholder="Ответ пользователю…" multiline maxLength={2000}/>
          <TouchableOpacity style={st.adminApprove} onPress={()=>saveSupportReply(ticket)}><Text style={st.adminActionText}>Сохранить ответ и закрыть</Text></TouchableOpacity>
          <TouchableOpacity style={ticket.status==='open'?st.adminReject:st.adminApprove} onPress={()=>setSupportTicketStatus(ticket,ticket.status==='open'?'closed':'open')}><Text style={ticket.status==='open'?st.adminRejectText:st.adminActionText}>{ticket.status==='open'?'Закрыть без ответа':'Открыть снова'}</Text></TouchableOpacity>
        </View>)}
      </>}
      {adminSection==='orders' && <>
        <View style={st.rowBetween}><Text style={st.heading}>История всех поездок</Text><Text style={st.muted}>{adminOrders.length} всего</Text></View>
        {adminOrders.length===0?<View style={st.emptyCard}><Text style={st.heading}>Поездок пока нет</Text></View>:adminOrders.map(o=><View key={o.id} style={st.orderCard}>
          <View style={st.rowBetween}><Text style={st.orderStatus}>{STATUS[o.status]||o.status}</Text><Text style={st.orderDate}>{new Date(o.created_at).toLocaleString('ru-RU')}</Text></View>
          <Text style={st.orderAddress}>● {o.pickup_address||'Место подачи не указано'}</Text>
          <Text style={st.orderAddress}>● {o.destination_address||'Назначение не указано'}</Text>
          <View style={{backgroundColor:P.pale,borderRadius:12,padding:11,marginTop:8,gap:5}}>
            <Text style={st.adminDetail}>Водитель: {o.driver_id ? o.driver_full_name : 'Не назначен'}</Text>
            {o.driver_id ? <Text style={st.adminDetail}>Автомобиль: {[o.driver_vehicle_color,o.driver_vehicle_make,o.driver_vehicle_model].filter(Boolean).join(' ')||'Данные не указаны'}</Text> : null}
            {o.driver_id ? <Text style={st.adminDetail}>Госномер: {o.driver_vehicle_plate||'Не указан'}</Text> : null}
          </View>
          <View style={st.rowBetween}><Text style={st.orderPrice}>{o.price_rub?fmt(o.price_rub):o.estimated_price_rub?fmt(o.estimated_price_rub):'Цена не указана'}</Text><Text style={st.muted}>ID: {String(o.id).slice(0,8)}</Text></View>
        </View>)}
      </>}
      <Text style={st.footnote}>Решение об одобрении принимается после личной проверки возраста, водительских документов и автомобиля.</Text>
    </ScrollView>}
    {tab === 'notifications' && <ScrollView contentContainerStyle={st.pageContent}>
      <View style={st.rowBetween}>
        <Text style={st.pageTitle}>Уведомления</Text>
        <TouchableOpacity onPress={loadNotifications} disabled={notificationsLoading}><Text style={st.refreshText}>Обновить</Text></TouchableOpacity>
      </View>
      {notifications.some(item => !item.read_at) && <TouchableOpacity style={st.markAllRead} onPress={markAllNotificationsRead}><Text style={st.markAllReadText}>Отметить все прочитанными</Text></TouchableOpacity>}
      {notificationsLoading ? <ActivityIndicator color={P.green}/> : notifications.length === 0 ? <View style={st.emptyCard}><Text style={st.heading}>Пока нет уведомлений</Text><Text style={st.muted}>Здесь появятся обновления по заказам и ответы поддержки.</Text></View> : notifications.map(item => <TouchableOpacity key={item.id} activeOpacity={0.8} onPress={() => markNotificationRead(item)} style={[st.notificationCard, !item.read_at && st.notificationUnread]}>
        <View style={st.rowBetween}><Text style={st.notificationTitle}>{item.title || 'Уведомление LadyGo'}</Text>{!item.read_at && <View style={st.notificationUnreadDot}/>}</View>
        <Text style={st.notificationBody}>{item.body || ''}</Text>
        <Text style={st.notificationDate}>{item.created_at ? new Date(item.created_at).toLocaleString('ru-RU') : ''}</Text>
      </TouchableOpacity>)}
      <TouchableOpacity style={st.phoneOrderBtn} onPress={() => setTab('ride')}><Text style={st.phoneOrderText}>Вернуться к поездкам</Text></TouchableOpacity>
    </ScrollView>}
    {tab === 'driver' && profile?.role === 'driver' && (() => {
      const mine = driverOrders.filter(o => o.driver_id === session.user.id);
      const active = mine.filter(o => ['accepted','arrived','in_progress'].includes(o.status));
      const available = driverOrders.filter(o => o.status === 'new' && !o.driver_id && !o.offer_id);
      const history = mine.filter(o => ['completed','cancelled','declined'].includes(o.status));
      const earnings = history.filter(o => o.status === 'completed').reduce((sum,o) => sum + Number(o.price_rub || 0), 0);
      const shown = driverSection === 'available' ? available
        : driverSection === 'active' ? active
        : driverSection === 'history' ? history
        : [...active, ...available];
      const tabs = [['overview','Обзор'],['available','Новые'],['active','Активные'],['history','История']];
      return <ScrollView contentContainerStyle={st.pageContent}>
        {active[0] && <View style={st.driverNavigationCard}>
          <View style={st.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={st.driverEyebrow}>НАВИГАЦИЯ ВОДИТЕЛЯ</Text>
              <Text style={st.heading}>{active[0].status === 'accepted' ? 'Маршрут к пассажиру' : active[0].status === 'arrived' ? 'Пассажир ожидает' : 'Маршрут поездки'}</Text>
              <Text style={st.muted}>{driverRouteError || (driverRouteInfo ? `${driverRouteInfo.km} км · около ${driverRouteInfo.minutes} мин · ${driverRouteInfo.label}` : 'Строим маршрут…')}</Text>
              {driverRouteError && <TouchableOpacity onPress={() => setDriverRouteRefresh(value => value + 1)} accessibilityRole="button" style={{ minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start', paddingHorizontal: 12 }}>
                <Text style={{ color: P.green, fontWeight: '900' }}>Повторить построение маршрута</Text>
              </TouchableOpacity>}
            </View>
            <TouchableOpacity style={st.driverRefresh} onPress={() => loadDriverOrders()}><Text style={st.driverRefreshText}>↻</Text></TouchableOpacity>
          </View>
          <MapPanel pickup={active[0].status === 'accepted' && driverLocation ? driverLocation : (active[0].pickup_lat != null && active[0].pickup_lng != null ? { latitude: Number(active[0].pickup_lat), longitude: Number(active[0].pickup_lng) } : null)}
            destination={active[0].status === 'accepted' ? (active[0].pickup_lat != null && active[0].pickup_lng != null ? { latitude: Number(active[0].pickup_lat), longitude: Number(active[0].pickup_lng) } : null) : (active[0].destination_lat != null && active[0].destination_lng != null ? { latitude: Number(active[0].destination_lat), longitude: Number(active[0].destination_lng) } : null)}
            route={driverRoute} driverLocation={driverLocation} mapHeight={340} allowPickDestination={false} onLocate={async () => driverLocation || await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }).then(p => ({ latitude: p.coords.latitude, longitude: p.coords.longitude }))}/>
          <Text style={st.muted}>{active[0].pickup_address} → {active[0].destination_address}</Text>
        </View>}
        {active[0] && renderTripChat()}
        <View style={st.driverHeader}>
          <View style={{flex:1}}>
            <Text style={st.driverEyebrow}>РАБОЧИЙ РАЗДЕЛ</Text>
            <Text style={st.pageTitle}>Панель водителя</Text>
            <Text style={st.driverSubtitle}>Профиль водителя и данные автомобиля</Text>
          </View>
          <TouchableOpacity style={st.driverRefresh} onPress={loadDriverOrders} disabled={driverLoading}>
            {driverLoading ? <ActivityIndicator color={P.green}/> : <Text style={st.driverRefreshText}>↻</Text>}
          </TouchableOpacity>
        </View>
        <View style={[st.driverModeHint, { backgroundColor: driverOnline ? '#EAF8F1' : '#F6F0E4', borderColor: driverOnline ? '#B9E5D0' : P.line }]}>
          <View style={st.driverModeIcon}><LineIcon name="car" size={25}/></View>
          <View style={{flex:1}}>
            <Text style={st.driverModeTitle}>{driverOnline ? 'Вы на линии' : 'Вы не на линии'}</Text>
            <Text style={st.driverModeSub}>{driverOnline ? 'Получаем предложения ближайших поездок' : 'Включите режим, чтобы получать заказы'}</Text>
          </View>
          <TouchableOpacity onPress={toggleDriverShift} disabled={driverPresenceLoading}
            style={{backgroundColor:driverOnline?'#FFFFFF':P.green,borderRadius:12,paddingHorizontal:14,paddingVertical:11}}>
            {driverPresenceLoading ? <ActivityIndicator color={driverOnline?P.green:P.white}/> :
              <Text style={{color:driverOnline?P.green:P.white,fontWeight:'900'}}>{driverOnline?'Завершить смену':'Выйти на линию'}</Text>}
          </TouchableOpacity>
        </View>
        <View style={st.adminStats}>
          <View style={st.adminStat}><Text style={st.adminStatValue}>{driverOrders.filter(o=>o.offer_id).length}</Text><Text style={st.adminStatLabel}>Предложения</Text></View>
          <View style={st.adminStat}><Text style={st.adminStatValue}>{driverOrders.filter(o=>['accepted','arrived','in_progress'].includes(o.status)).length}</Text><Text style={st.adminStatLabel}>Активные</Text></View>
          <View style={st.adminStat}><Text style={st.adminStatValue}>{fmt(driverOrders.filter(o=>o.status==='completed').reduce((sum,o)=>sum+Number(o.price_rub||0),0))}</Text><Text style={st.adminStatLabel}>Заработано</Text></View>
        </View>
        <View style={st.adminTabs}>
          {tabs.map(([id,label])=><TouchableOpacity key={id} onPress={()=>setDriverSection(id)} style={[st.adminTab,driverSection===id&&st.adminTabActive]}>
            <Text style={[st.adminTabText,driverSection===id&&st.adminTabTextActive]}>{label}</Text>
          </TouchableOpacity>)}
        </View>
        {shown.length===0 ? <View style={st.emptyCard}>
          <Text style={st.heading}>{driverSection==='available'?'Пока нет предложений':driverSection==='active'?'Нет активных поездок':driverSection==='history'?'История пока пуста':'Ожидаем заказы'}</Text>
          <Text style={st.muted}>{driverOnline?'Когда рядом появится заказ, предложение отобразится здесь.':'Выйдите на линию, чтобы начать получать заказы.'}</Text>
        </View> : shown.map(order=><View key={order.id} style={st.orderCard}>
          <View style={st.rowBetween}>
            <Text style={st.orderStatus}>{order.offer_id?'Новый заказ':STATUS[order.status]||order.status}</Text>
            <Text style={st.orderDate}>{order.created_at?new Date(order.created_at).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}):''}</Text>
          </View>
          <Text style={st.orderAddress}>● {order.pickup_address}</Text>
          <Text style={st.orderAddress}>● {order.destination_address}</Text>
          <Text style={st.muted}>{order.offer_expires_at?'Предложение до '+new Date(order.offer_expires_at).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}):'ID '+String(order.id).slice(0,8)}</Text>
          {order.offer_id && <View style={{flexDirection:'row',gap:8,marginTop:10}}>
            <TouchableOpacity onPress={()=>acceptDriverOrder(order)} disabled={busy} style={{flex:1,backgroundColor:P.green,borderRadius:12,padding:13,alignItems:'center'}}>
              <Text style={{color:P.white,fontWeight:'900'}}>Принять заказ</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={()=>declineDriverOrder(order)} style={{borderWidth:1,borderColor:P.line,borderRadius:12,padding:13,alignItems:'center'}}>
              <Text style={{color:P.ink,fontWeight:'800'}}>Отказаться</Text>
            </TouchableOpacity>
          </View>}
          {order.status==='accepted' && <TouchableOpacity onPress={()=>updateDriverStatus(order,'arrived')} style={[st.primaryBtn,{width:'100%',alignSelf:'stretch',paddingHorizontal:12}]}><Text style={st.primaryText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>Я на месте</Text></TouchableOpacity>}
          {order.status==='arrived' && <TouchableOpacity onPress={()=>updateDriverStatus(order,'in_progress')} style={st.primaryBtn}><Text style={st.primaryText}>Начать поездку</Text></TouchableOpacity>}
          {order.status==='in_progress' && <TouchableOpacity onPress={()=>updateDriverStatus(order,'completed')} style={st.primaryBtn}><Text style={st.primaryText}>Завершить поездку</Text></TouchableOpacity>}
        </View>)}
        <View style={st.vehicleEditorCard}>
          <View style={st.rowBetween}><Text style={st.heading}>Фото водителя</Text><Text style={st.vehicleEditorHint}>Для карточки поездки</Text></View>
          <View style={st.driverPhotoEditorRow}>
            {driverPhotoPreview ? <Image source={{ uri: driverPhotoPreview }} style={st.driverPhotoPreview} /> : <View style={st.driverPhotoPlaceholder}><LineIcon name="user" size={30}/></View>}
            <View style={{ flex: 1, gap: 8 }}>
              <Text style={st.vehicleEditorHint}>Пассажир увидит это фото вместе с именем и рейтингом водителя</Text>
              <TouchableOpacity style={st.vehiclePhotoButton} onPress={chooseDriverPhoto} disabled={driverPhotoUploading}>
                {driverPhotoUploading ? <ActivityIndicator color={P.green}/> : <Text style={st.vehiclePhotoButtonText}>{driverPhotoPreview ? 'Изменить фото водителя' : 'Добавить фото водителя'}</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
        <View style={st.vehicleEditorCard}>
          <View style={st.rowBetween}><Text style={st.heading}>Мой автомобиль</Text><Text style={st.vehicleEditorHint}>Данные для пассажира</Text></View>
          {vehiclePhotoPreview ? <Image source={{ uri: vehiclePhotoPreview }} style={st.vehiclePhotoPreview} resizeMode="cover" /> : <View style={st.vehiclePhotoPlaceholder}><LineIcon name="car" size={30}/><Text style={st.vehiclePhotoPlaceholderText}>Добавь фото своего автомобиля</Text></View>}
          <TouchableOpacity style={st.vehiclePhotoButton} onPress={chooseVehiclePhoto} disabled={vehicleUploading}>
            {vehicleUploading ? <ActivityIndicator color={P.green}/> : <Text style={st.vehiclePhotoButtonText}>{vehiclePhotoPreview ? 'Изменить фото машины' : 'Добавить фото машины'}</Text>}
          </TouchableOpacity>
          <TextInput style={st.phoneInput} value={vehicleForm.display_name} onChangeText={v=>setVehicleForm(p=>({...p,display_name:v}))} placeholder="Имя водителя (как увидит пассажир)" maxLength={120}/>
          <View style={st.vehicleInputRow}>
            <TextInput style={[st.phoneInput,{flex:1}]} value={vehicleForm.vehicle_make} onChangeText={v=>setVehicleForm(p=>({...p,vehicle_make:v}))} placeholder="Марка (например, Kia)" maxLength={60}/>
            <TextInput style={[st.phoneInput,{flex:1}]} value={vehicleForm.vehicle_model} onChangeText={v=>setVehicleForm(p=>({...p,vehicle_model:v}))} placeholder="Модель" maxLength={60}/>
          </View>
          <View style={st.vehicleInputRow}>
            <TextInput style={[st.phoneInput,{flex:1}]} value={vehicleForm.vehicle_color} onChangeText={v=>setVehicleForm(p=>({...p,vehicle_color:v}))} placeholder="Цвет" maxLength={40}/>
            <TextInput style={[st.phoneInput,{flex:1}]} value={vehicleForm.vehicle_year} onChangeText={v=>setVehicleForm(p=>({...p,vehicle_year:v.replace(/[^0-9]/g,'').slice(0,4)}))} placeholder="Год выпуска" keyboardType="number-pad" maxLength={4}/>
          </View>
          <TextInput style={st.phoneInput} value={vehicleForm.vehicle_plate} onChangeText={v=>setVehicleForm(p=>({...p,vehicle_plate:v.toUpperCase()}))} placeholder="Государственный номер" maxLength={24} autoCapitalize="characters"/>
          <TouchableOpacity style={st.vehicleSaveButton} onPress={saveVehicleProfile} disabled={vehicleSaving || vehicleUploading}>
            {vehicleSaving ? <ActivityIndicator color={P.white}/> : <Text style={st.vehicleSaveText}>Сохранить данные автомобиля</Text>}
          </TouchableOpacity>
        </View>
        <Text style={st.footnote}>Заказы поступают только одобренным водителям, находящимся на линии и передающим актуальную геопозицию.</Text>
      </ScrollView>;
    })()}
    {tab === 'apply' && profile?.role === 'passenger' && <ScrollView contentContainerStyle={st.pageContent} keyboardShouldPersistTaps="handled">
      <Text style={st.pageTitle}>Анкета водителя</Text>
      <Text style={st.formIntro}>Заполни поля по порядку. Звёздочкой отмечены обязательные данные. После отправки заявку проверит администратор.</Text>
      <Text style={st.formLabel}>ФИО полностью *</Text>
      <TextInput style={st.authInput} placeholder="Например: Иванов Иван Иванович" placeholderTextColor="#8A8377" value={application.full_name} onChangeText={v=>setApplication(p=>({...p,full_name:v}))} autoCapitalize="words" returnKeyType="next"/>
      <Text style={st.formLabel}>Номер телефона *</Text>
      <TextInput style={st.authInput} placeholder="+7 999 123-45-67" placeholderTextColor="#8A8377" keyboardType="phone-pad" value={application.phone} onChangeText={v=>setApplication(p=>({...p,phone:v}))}/>
      <Text style={st.formLabel}>Стаж вождения</Text>
      <TextInput style={st.authInput} placeholder="Например: 5 лет" placeholderTextColor="#8A8377" value={application.experience} onChangeText={v=>setApplication(p=>({...p,experience:v}))}/>
      <Text style={st.sectionTitle}>Автомобиль</Text>
      <Text style={st.formLabel}>Марка автомобиля *</Text>
      <TextInput style={st.authInput} placeholder="Например: Kia" placeholderTextColor="#8A8377" value={application.vehicle_make} onChangeText={v=>setApplication(p=>({...p,vehicle_make:v}))}/>
      <Text style={st.formLabel}>Модель автомобиля *</Text>
      <TextInput style={st.authInput} placeholder="Например: Rio" placeholderTextColor="#8A8377" value={application.vehicle_model} onChangeText={v=>setApplication(p=>({...p,vehicle_model:v}))}/>
      <Text style={st.formLabel}>Цвет автомобиля</Text>
      <TextInput style={st.authInput} placeholder="Например: белый" placeholderTextColor="#8A8377" value={application.vehicle_color} onChangeText={v=>setApplication(p=>({...p,vehicle_color:v}))}/>
      <Text style={st.formLabel}>Государственный номер</Text>
      <TextInput style={st.authInput} placeholder="Например: А123ВС 26" placeholderTextColor="#8A8377" value={application.vehicle_plate} onChangeText={v=>setApplication(p=>({...p,vehicle_plate:v.toUpperCase()}))} autoCapitalize="characters"/>
      <Text style={st.formLabel}>Год выпуска</Text>
      <TextInput style={st.authInput} placeholder="Например: 2020" placeholderTextColor="#8A8377" keyboardType="number-pad" value={application.vehicle_year} onChangeText={v=>setApplication(p=>({...p,vehicle_year:v.replace(/[^0-9]/g,'').slice(0,4)}))} maxLength={4}/>
      <Text style={st.formLabel}>Водительские документы</Text>
      <TextInput style={st.authInput} placeholder="Укажи категорию и дополнительные сведения" placeholderTextColor="#8A8377" value={application.license_info} onChangeText={v=>setApplication(p=>({...p,license_info:v}))}/>
      <Text style={st.sectionTitle}>Фотографии</Text>
      <View style={st.adminPhotoRow}>
        <TouchableOpacity style={st.applicationPhotoButton} onPress={()=>uploadApplicationPhoto('avatar')}><Text style={st.applicationPhotoText}>{applicationAvatar?'✓ Фото профиля добавлено':'+ Сделать фото профиля'}</Text></TouchableOpacity>
        <TouchableOpacity style={st.applicationPhotoButton} onPress={()=>uploadApplicationPhoto('vehicle')}><Text style={st.applicationPhotoText}>{applicationVehiclePhoto?'✓ Фото машины добавлено':'+ Сфотографировать машину'}</Text></TouchableOpacity>
      </View>
      <TouchableOpacity style={st.adultConfirm} onPress={()=>setApplicationAdult(v=>!v)}><Text style={st.adultConfirmText}>{applicationAdult?'☑':'□'} Мне исполнилось 18 лет</Text></TouchableOpacity>
      <TouchableOpacity style={[st.primaryBtn,(!applicationAdult||applicationSaving)&&st.disabled]} onPress={submitDriverApplication} disabled={!applicationAdult||applicationSaving}>
        {applicationSaving?<ActivityIndicator color={P.white}/>:<Text style={st.primaryText}>Отправить анкету</Text>}
      </TouchableOpacity>
      <Text style={st.footnote}>К работе допускаются только совершеннолетние кандидаты после проверки документов администратором.</Text>
    </ScrollView>}
    {tab === 'support' && <ScrollView contentContainerStyle={st.pageContent} keyboardShouldPersistTaps="handled">
      <Text style={st.pageTitle}>Поддержка LadyGo</Text>
      <Text style={st.formIntro}>Сначала укажи тему, затем подробно опиши вопрос. Обращение сохранится в системе и будет доступно администратору.</Text>
      <Text style={st.formLabel}>Тема обращения</Text>
      <TextInput style={st.authInput} value={supportSubject} onChangeText={setSupportSubject} placeholder="Например: Не могу войти в аккаунт" placeholderTextColor="#8A8377" maxLength={120} returnKeyType="next"/>
      <Text style={st.formLabel}>Описание проблемы</Text>
      <TextInput style={[st.authInput,st.formMultiline]} value={supportMessage} onChangeText={setSupportMessage} placeholder="Что произошло? На каком экране? Что показывает приложение? Укажи шаги, после которых возникла ошибка." placeholderTextColor="#8A8377" multiline maxLength={4000}/>
      <TouchableOpacity style={[st.primaryBtn, supportSending&&st.disabled]} onPress={submitSupportTicket} disabled={supportSending}>{supportSending?<ActivityIndicator color={P.white}/>:<Text style={st.primaryText}>Отправить обращение</Text>}</TouchableOpacity>
      <View style={st.rowBetween}><Text style={st.heading}>Мои обращения</Text><TouchableOpacity onPress={loadMyTickets}><Text style={st.refreshText}>Обновить</Text></TouchableOpacity></View>
      {myTickets.map(ticket=><View key={ticket.id} style={st.adminApplicationCard}>
        <View style={st.rowBetween}><Text style={st.adminApplicantName}>{ticket.subject}</Text><Text style={[st.adminStatus,ticket.status==='open'?st.adminStatusPending:st.adminStatusApproved]}>{ticket.status==='open'?'Открыто':'Закрыто'}</Text></View>
        <Text style={st.adminDate}>{new Date(ticket.created_at).toLocaleString('ru-RU')}</Text>
        <Text style={st.adminDetail}>{ticket.message}</Text>
        {ticket.admin_reply ? <Text style={st.adminDetail}>Ответ поддержки: {ticket.admin_reply}</Text> : <Text style={st.muted}>Ожидает ответа</Text>}
      </View>)}
    </ScrollView>}
    {tab === 'profile' && <ScrollView contentContainerStyle={st.pageContent}><Text style={st.pageTitle}>Профиль</Text>
      <View style={st.profileCard}><View style={st.profileAvatar}><Text style={st.profileAvatarText}>{(profile?.phone || profile?.email || 'L').slice(0,1).toUpperCase()}</Text></View><Text style={st.heading}>{profile?.phone || profile?.email || 'Аккаунт LadyGo'}</Text><Text style={st.muted}>{profile?.role === 'driver' ? 'Водитель' : profile?.role === 'admin' ? 'Администратор' : 'Пассажир'}</Text></View>
      <TouchableOpacity style={st.profileRow} onPress={() => setTab('orders')}><Text style={st.profileRowIcon}>◷</Text><Text style={st.profileRowText}>История поездок</Text><Text style={st.chevron}>›</Text></TouchableOpacity>
      {profile?.role === 'admin' && <TouchableOpacity style={st.profileRow} onPress={() => { setTab('admin'); loadAdminOrders(); loadAdminApplications(); loadAdminDrivers(); loadAdminTickets(); loadAdminAccounts(); }}><View style={st.profileRowIcon}><LineIcon name="gear" size={22}/></View><Text style={st.profileRowText}>Панель администратора</Text><Text style={st.chevron}>›</Text></TouchableOpacity>}
      {profile?.role === 'passenger' && (myApplication?.status === 'pending'
        ? <View style={st.applicationStatusCard}><Text style={st.applicationStatusTitle}>Заявка водителя на проверке</Text><Text style={st.muted}>Повторно отправлять анкету не нужно. Администратор рассмотрит её и обновит статус здесь.</Text></View>
        : <TouchableOpacity style={st.profileRow} onPress={() => setTab('apply')}><View style={st.profileRowIcon}><LineIcon name="car" size={22}/></View><View style={{flex:1}}><Text style={st.profileRowText}>{myApplication?.status === 'rejected' ? 'Подать заявку водителя повторно' : 'Стать водителем LadyGo'}</Text><Text style={st.muted}>{myApplication?.status === 'rejected' ? (myApplication.review_note || myApplication.admin_note || 'Можно отправить новую заявку') : 'Подключиться к сервису и принимать заказы'}</Text></View><Text style={st.chevron}>›</Text></TouchableOpacity>)}

      <TouchableOpacity style={st.profileRow} onPress={() => { setTab('support'); loadMyTickets(); }}><View style={st.profileRowIcon}><LineIcon name="support" size={22}/></View><Text style={st.profileRowText}>Поддержка и обращения</Text><Text style={st.chevron}>›</Text></TouchableOpacity>
      <TouchableOpacity style={st.logout} onPress={signOut}><Text style={st.logoutText}>Выйти из аккаунта</Text></TouchableOpacity>
      <Text style={st.footnote}>LadyGo · версия {Constants.expoConfig?.version || Constants.nativeApplicationVersion || '—'}</Text>
    </ScrollView>}
    <View style={st.bottomNav}>
      {(profile?.role === 'driver' ? [['ride','pin','Поездки',() => setTab('ride')],['driver','car','Водитель',() => { setTab('driver'); loadDriverOrders(); }],['support','chat','Чат',() => { setTab('support'); loadMyTickets(); }],['profile','user','Профиль',() => setTab('profile')]] : [['ride','pin','Поездки',() => setTab('ride')],['orders','clock','Статус',() => setTab('orders')],['support','chat','Чат',() => { setTab('support'); loadMyTickets(); }],['profile','user','Профиль',() => setTab('profile')]]).map(([id,icon,label,action]) => <TouchableOpacity key={id} style={st.navItem} onPress={action}><View style={st.navIcon}><LineIcon name={icon} size={23} color={(tab === id || (id === 'driver' && tab === 'apply')) ? P.green : '#87938A'}/></View><Text style={[st.navLabel, (tab === id || (id === 'driver' && tab === 'apply')) && st.navActive]}>{label}</Text></TouchableOpacity>)}
    </View>
    {incomingOffer && profile?.role === 'driver' && <View style={st.offerOverlay}>
      <View style={st.offerCard}>
        <View style={st.offerTopRow}>
          <View style={{flex:1}}>
            <Text style={st.offerEyebrow}>LADYGO · НОВОЕ ПРЕДЛОЖЕНИЕ</Text>
            <Text style={st.offerTitle}>Новый заказ</Text>
          </View>
          <View style={st.offerTimer}>
            <Text style={st.offerTimerNumber}>{offerSecondsLeft}</Text>
            <Text style={st.offerTimerCaption}>секунд</Text>
          </View>
        </View>
        <View style={st.offerRouteRow}>
          <View style={st.offerRouteRail}><View style={st.offerRouteDot}/><View style={st.offerRouteLine}/><View style={st.offerRouteDotEnd}/></View>
          <View style={{flex:1,gap:12}}>
            <View><Text style={st.offerRouteLabel}>ОТКУДА</Text><Text style={st.offerAddress}>{incomingOffer.pickup_address || 'Адрес подачи не указан'}</Text></View>
            <View><Text style={st.offerRouteLabel}>КУДА</Text><Text style={st.offerAddress}>{incomingOffer.destination_address || 'Адрес назначения не указан'}</Text></View>
          </View>
        </View>
        <Text style={st.offerSwipeHint}>Проведите зелёную кнопку вправо, чтобы принять</Text>
        <View style={st.offerSliderTrack}>
          <Text style={st.offerSliderText}>ПРИНЯТЬ ЗАКАЗ</Text>
          <Animated.View {...offerPanResponder.panHandlers} style={[st.offerSliderThumb,{transform:[{translateX:offerSlideX}]}]}>
            <Text style={st.offerSliderArrow}>›</Text>
          </Animated.View>
        </View>
        <TouchableOpacity style={st.offerDeclineButton} onPress={()=>declineDriverOrder(incomingOffer)}>
          <Text style={st.offerDeclineText}>Отклонить заказ</Text>
        </TouchableOpacity>
      </View>
    </View>}
  </SafeAreaView>;
}

const st = StyleSheet.create({
  screen: { flex: 1, backgroundColor: P.white },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, backgroundColor: P.white },
  auth: { flex: 1, backgroundColor: P.white, paddingHorizontal: 26, paddingVertical: 30, justifyContent: 'center' },
  authLogo: { alignItems: 'center', marginBottom: 38 },
  logo: { color: P.green, fontSize: 42, fontWeight: '900', letterSpacing: -2 },
  tagline: { color: P.muted, fontSize: 15, marginTop: 4 },
  authCard: { gap: 18 },
  heading: { color: P.ink, fontSize: 24, lineHeight: 32, fontWeight: '800', letterSpacing: -0.25, flexShrink: 1 },
  authInput: { borderWidth: 1, borderColor: P.line, borderRadius: 18, paddingHorizontal: 17, paddingVertical: 17, minHeight: 60, fontSize: 16, color: P.ink, backgroundColor: '#FFFCF6' },
  formIntro: { color: P.muted, fontSize: 15, lineHeight: 24, marginBottom: 8 },
  formLabel: { color: P.ink, fontSize: 15, fontWeight: '800', marginTop: 8, marginBottom: 0 },
  formMultiline: { minHeight: 148, textAlignVertical: 'top', paddingTop: 16 },
  markAllRead: { alignSelf: 'flex-end', paddingVertical: 8, paddingHorizontal: 4 },
  markAllReadText: { color: P.green, fontWeight: '800', fontSize: 13 },
  notificationCard: { borderWidth: 1, borderColor: P.line, borderRadius: 20, padding: 18, backgroundColor: P.white, gap: 10 },
  notificationUnread: { backgroundColor: '#F1F8F3', borderColor: '#B9DCC8' },
  notificationTitle: { color: P.ink, fontWeight: '900', fontSize: 15, flex: 1 },
  notificationBody: { color: P.ink, fontSize: 15, lineHeight: 23 },
  notificationDate: { color: P.muted, fontSize: 11 },
  notificationUnreadDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: P.green },
  primaryBtn: { backgroundColor: P.green, minHeight: 62, borderRadius: 20, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22, marginTop: 6, elevation: 2 },
  primaryText: { color: P.white, fontSize: 17, fontWeight: '800', textAlign: 'center', lineHeight: 23 },
  phoneOrderBtn: { minHeight: 56, borderRadius: 18, borderWidth: 1.5, borderColor: P.green, backgroundColor: P.white, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  phoneOrderText: { color: P.green, fontSize: 15, fontWeight: '800' },
  switchText: { color: P.green, textAlign: 'center', fontWeight: '700', padding: 12 },
  footnote: { color: P.muted, fontSize: 11, textAlign: 'center', marginTop: 20 },
  topbar: { height: 82, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: P.white, borderBottomWidth: 1, borderColor: P.line, zIndex: 12, elevation: 3 },
  topbarWithMode: { height: 142, alignItems: 'flex-start', paddingTop: 10, paddingBottom: 58 },
  topbarOverlay: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: 'transparent', borderBottomWidth: 0, elevation: 0, zIndex: 40 },
  brandBlock: { flexDirection: 'row', alignItems: 'center', gap: 11, flexShrink: 1, minWidth: 0 },
  topLogo: { width: 58, height: 58, borderRadius: 29, borderWidth: 1, borderColor: P.gold, backgroundColor: P.pale },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 9, flexShrink: 0 },
  headerAction: { width: 48, height: 48, borderRadius: 24, backgroundColor: P.pale, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: P.line },
  headerActionIcon: { color: P.green, fontSize: 23, fontWeight: '700' },
  notificationDot: { position: 'absolute', top: 7, right: 7, width: 8, height: 8, borderRadius: 4, backgroundColor: P.gold, borderWidth: 1, borderColor: P.white },
  logoSmall: { color: P.green, fontSize: 26, lineHeight: 32, fontWeight: '900', letterSpacing: -0.6 },
  topSub: { color: P.muted, fontSize: 12, lineHeight: 17, marginTop: 1 },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: P.pale, alignItems: 'center', justifyContent: 'center' },
  modeSwitch: { position: 'absolute', left: 16, right: 16, bottom: 8, flexDirection: 'row', backgroundColor: P.pale, borderRadius: 18, padding: 5, gap: 5, borderWidth: 1, borderColor: P.line },
  modeOption: { flex: 1, minWidth: 0, minHeight: 48, paddingHorizontal: 10, paddingVertical: 10, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  modeOptionActive: { backgroundColor: P.green, elevation: 2, shadowColor: P.green, shadowOpacity: 0.2, shadowRadius: 5, shadowOffset: { width: 0, height: 2 } },
  modeText: { color: P.muted, fontSize: 13, lineHeight: 18, fontWeight: '900', flexShrink: 1, textAlign: 'center' },
  modeTextActive: { color: P.white },
  adminTopButton: { position: 'absolute', left: 12, right: 12, bottom: 6, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 9, borderRadius: 13, backgroundColor: P.pale, borderWidth: 1, borderColor: '#E8DEC9' },
  adminTopButtonActive: { backgroundColor: P.green, borderColor: P.green },
  adminTopButtonText: { color: P.green, fontSize: 12, fontWeight: '900' },
  adminTopButtonTextActive: { color: P.white },
  adminRefresh: { width: 42, height: 42, borderRadius: 14, backgroundColor: P.pale, alignItems: 'center', justifyContent: 'center' },
  adminRefreshText: { color: P.green, fontSize: 25, fontWeight: '900' },
  adminStats: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  adminStat: { flexGrow: 1, flexBasis: '30%', minWidth: 92, backgroundColor: '#F6F0E4', borderWidth: 1, borderColor: P.line, borderRadius: 19, padding: 15, gap: 8 },
  adminStatValue: { color: P.green, fontSize: 23, lineHeight: 29, fontWeight: '900', flexWrap: 'wrap' },
  adminStatLabel: { color: P.muted, fontSize: 11, lineHeight: 16, fontWeight: '800' },
  adminHero: { flexDirection: 'row', alignItems: 'center', gap: 15, backgroundColor: '#F6F0E4', borderWidth: 1, borderColor: '#E8DEC9', borderRadius: 22, padding: 19 },
  adminEyebrow: { color:P.green, fontSize:9, fontWeight:'900', letterSpacing:1.2, marginBottom:5 },
  adminTabs: { flexDirection: 'row', gap: 9, flexWrap: 'wrap' },
  adminTab: { paddingHorizontal: 15, paddingVertical: 13, borderRadius: 15, backgroundColor: '#F6F0E4', borderWidth: 1, borderColor: P.line, minHeight: 46, justifyContent: 'center' },
  adminTabActive: { backgroundColor:P.green, borderColor:P.green },
  adminTabText: { color: P.muted, fontSize: 12, lineHeight: 17, fontWeight: '800' },
  adminTabTextActive: { color:P.white },
  adminApplicationCard: { backgroundColor: P.white, borderWidth: 1, borderColor: P.line, borderRadius: 21, padding: 18, gap: 12 },
  adminApplicantName: { color:P.ink, fontSize:16, fontWeight:'900', flexShrink:1 },
  adminDetail: { color: P.ink, fontSize: 14, lineHeight: 21 },
  adminDate: { color:P.muted, fontSize:10 },
  adminStatus: { overflow:'hidden', borderRadius:20, paddingHorizontal:9, paddingVertical:6, fontSize:10, fontWeight:'900' },
  adminStatusPending: { backgroundColor:'#FFF0D7', color:'#8A5A00' },
  adminStatusApproved: { backgroundColor:'#E5F6EC', color:'#247448' },
  adminStatusRejected: { backgroundColor:'#F6F0E4', color:'#176344' },
  adminPhotoRow: { flexDirection:'row', gap:10, flexWrap:'wrap', alignItems:'center' },
  adminPhoto: { width:64, height:64, borderRadius:15, backgroundColor:P.pale },
  adminCarPhoto: { width:132, height:82, borderRadius:13, backgroundColor:P.pale },
  adminActionRow: { flexDirection:'row', gap:9, marginTop:4 },
  adminApprove: { flex: 1, minHeight: 50, borderRadius: 15, backgroundColor: '#218653', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  adminReject: { flex: 1, minHeight: 50, borderRadius: 15, backgroundColor: '#F6F0E4', borderWidth: 1, borderColor: '#E8DEC9', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  adminActionText: { color:'#FFFFFF', fontWeight:'900', fontSize:12 },
  adminRejectText: { color:'#10432F', fontWeight:'900', fontSize:12 },
  applicationStatusCard: { backgroundColor: '#F6F0E4', borderRadius: 19, padding: 18, gap: 9, borderWidth: 1, borderColor: '#E8DEC9' },
  applicationStatusTitle: { color:P.green, fontWeight:'900', fontSize:14 },
  applicationPhotoButton: { flex: 1, minHeight: 58, padding: 13, borderRadius: 16, backgroundColor: P.pale, alignItems: 'center', justifyContent: 'center' },
  applicationPhotoText: { color:P.green, fontSize:11, fontWeight:'900', textAlign:'center' },
  adultConfirm: { padding: 17, borderRadius: 17, backgroundColor: '#F6F0E4', borderWidth: 1, borderColor: P.line },
  adultConfirmText: { color:P.ink, fontSize:13, fontWeight:'800' },
  offerOverlay: { position:'absolute', top:0, left:0, right:0, bottom:0, zIndex:1000, elevation:40, backgroundColor:'rgba(16,35,25,0.58)', justifyContent:'center', paddingHorizontal:18, paddingVertical:24 },
  offerCard: { backgroundColor: P.white, borderRadius: 28, padding: 23, gap: 18, borderWidth: 1, borderColor: '#E8DEC9', elevation: 18 },
  offerTopRow: { flexDirection:'row', alignItems:'center', justifyContent:'space-between', gap:12 },
  offerEyebrow: { color:P.green, fontSize:9, fontWeight:'900', letterSpacing:1.1, marginBottom:5 },
  offerTitle: { color:P.ink, fontSize:25, fontWeight:'900' },
  offerTimer: { width:64, height:64, borderRadius:20, backgroundColor:'#F7EBDD', alignItems:'center', justifyContent:'center' },
  offerTimerNumber: { color:'#9C4B22', fontSize:24, fontWeight:'900', lineHeight:27 },
  offerTimerCaption: { color:'#9C4B22', fontSize:9, fontWeight:'800' },
  offerPriceRow: { backgroundColor:'#EAF4EC', borderRadius:17, padding:13, flexDirection:'row', alignItems:'center', justifyContent:'space-between' },
  offerPrice: { color:P.green, fontSize:25, fontWeight:'900' },
  offerPriceCaption: { color:P.muted, fontSize:11, fontWeight:'700' },
  offerRouteRow: { flexDirection:'row', gap:12, paddingVertical:4 },
  offerRouteRail: { width:13, alignItems:'center', paddingTop:5 },
  offerRouteDot: { width:10, height:10, borderRadius:5, backgroundColor:P.green },
  offerRouteLine: { width:2, height:31, backgroundColor:'#C7DDCE' },
  offerRouteDotEnd: { width:10, height:10, borderRadius:5, backgroundColor:P.gold },
  offerRouteLabel: { color:P.muted, fontSize:9, fontWeight:'900', letterSpacing:0.8, marginBottom:3 },
  offerAddress: { color: P.ink, fontSize: 14, fontWeight: '700', lineHeight: 22 },
  offerSwipeHint: { color:P.muted, fontSize:11, fontWeight:'700', textAlign:'center' },
  offerSliderTrack: { height:66, borderRadius:19, backgroundColor:'#EAF4EC', justifyContent:'center', alignItems:'center', overflow:'hidden', paddingHorizontal:6 },
  offerSliderText: { color:P.green, fontSize:12, fontWeight:'900', letterSpacing:0.7 },
  offerSliderThumb: { position:'absolute', left:6, top:6, width:54, height:54, borderRadius:16, backgroundColor:P.green, alignItems:'center', justifyContent:'center', elevation:5 },
  offerSliderArrow: { color:P.white, fontSize:36, fontWeight:'900', lineHeight:39 },
  offerDeclineButton: { minHeight:46, borderRadius:15, borderWidth:1, borderColor:'#E8DEC9', backgroundColor:'#FBF8F1', alignItems:'center', justifyContent:'center' },
  offerDeclineText: { color:P.ink, fontSize:13, fontWeight:'900' },
  driverNavigationCard: { backgroundColor: P.white, borderWidth: 1, borderColor: P.line, borderRadius: 22, padding: 17, gap: 14, overflow: 'hidden' },
  driverHeader: { flexDirection: 'row', alignItems: 'center', gap: 15 },
  driverEyebrow: { color: P.green, fontSize: 9, fontWeight: '900', letterSpacing: 1.3, marginBottom: 5 },
  driverSubtitle: { color: P.muted, fontSize: 14, lineHeight: 21, marginTop: 1 },
  driverRefresh: { width: 48, height: 48, borderRadius: 16, backgroundColor: P.pale, alignItems: 'center', justifyContent: 'center' },
  driverRefreshText: { color: P.green, fontSize: 26, fontWeight: '900' },
  driverModeHint: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 18, borderRadius: 20, backgroundColor: '#F6F0E4', borderWidth: 1, borderColor: '#E8DEC9' },
  driverModeIcon: { fontSize: 24 },
  driverModeTitle: { color: P.ink, fontSize: 15, lineHeight: 21, fontWeight: '900' },
  driverModeSub: { color: P.muted, fontSize: 12, lineHeight: 18, marginTop: 4 },
  driverOnlineDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: P.green },
  shiftButton: { minHeight: 58, borderRadius: 18, backgroundColor: P.green, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  shiftButtonOff: { backgroundColor: P.green },
  shiftButtonText: { color: P.white, fontSize: 16, lineHeight: 22, fontWeight: '900', textAlign: 'center' },
  driverStatsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  driverStatCard: { flex: 1, minWidth: 92, backgroundColor: '#FFFCF6', borderWidth: 1, borderColor: P.line, borderRadius: 18, padding: 15, gap: 9 },
  driverStatValue: { color: P.green, fontSize: 25, lineHeight: 31, fontWeight: '900', flexShrink: 1 },
  driverStatLabel: { color: P.muted, fontSize: 11, lineHeight: 16, fontWeight: '800' },
  driverEarningsCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1F2923', borderRadius: 18, padding: 16 },
  driverEarningsLabel: { color: '#E8DEC9', fontSize: 9, fontWeight: '900', letterSpacing: 0.7 },
  driverEarningsValue: { color: P.white, fontSize: 25, fontWeight: '900', marginTop: 5 },
  driverEarningsNote: { color: '#756F63', fontSize: 10, marginTop: 2 },
  driverEarningsIcon: { color: '#C79A38', fontSize: 36, fontWeight: '900', paddingHorizontal: 8 },
  driverTabs: { gap: 9, paddingVertical: 5 },
  driverTab: { paddingHorizontal: 16, paddingVertical: 13, borderRadius: 15, backgroundColor: '#F6F0E4', borderWidth: 1, borderColor: '#F6F0E4', minHeight: 46, justifyContent: 'center' },
  driverTabActive: { backgroundColor: P.green, borderColor: P.green },
  driverTabText: { color: P.muted, fontSize: 12, lineHeight: 17, fontWeight: '800' },
  driverTabTextActive: { color: P.white },
  driverSecondaryBtn: { paddingHorizontal: 17, paddingVertical: 11, borderRadius: 13, backgroundColor: P.pale, marginTop: 5 },
  driverSecondaryText: { color: P.green, fontSize: 12, fontWeight: '900' },
  driverOrderCard: { borderWidth: 1, borderColor: P.line, borderRadius: 22, padding: 18, gap: 16, backgroundColor: P.white },
  driverStatusPill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20 },
  driverStatusNew: { backgroundColor: '#F6F0E4' },
  driverStatusActive: { backgroundColor: '#F0E8D8' },
  driverStatusDone: { backgroundColor: '#E6F5EE' },
  driverStatusText: { color: P.ink, fontSize: 10, fontWeight: '900' },
  driverRouteBlock: { flexDirection: 'row', gap: 14, paddingVertical: 6 },
  driverRouteRail: { width: 12, alignItems: 'center', paddingVertical: 3 },
  driverRouteDotStart: { width: 9, height: 9, borderRadius: 5, backgroundColor: P.green },
  driverRouteLine: { width: 1, height: 24, backgroundColor: '#D8E6D6' },
  driverRouteDotEnd: { width: 9, height: 9, borderRadius: 5, backgroundColor: P.green },
  driverRouteCaption: { color: P.muted, fontSize: 9, fontWeight: '900', letterSpacing: 0.8, marginBottom: 3 },
  driverRouteAddress: { color: P.ink, fontSize: 14, lineHeight: 22, fontWeight: '600', flexShrink: 1 },
  driverOrderMeta: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderColor: '#F6F0E4', paddingTop: 11 },
  driverOrderPrice: { color: P.green, fontSize: 17, fontWeight: '900' },
  driverOrderPayment: { color: P.ink, fontSize: 12, fontWeight: '800' },
  driverActions: { gap: 8 },
  chatCard: { backgroundColor: '#FFFCF6', borderWidth: 1, borderColor: '#E8DEC9', borderRadius: 21, padding: 17, gap: 14 },
  chatHint: { color: P.muted, fontSize: 10, fontWeight: '700' },
  chatMessages: { maxHeight: 280, minHeight: 110 },
  chatEmpty: { color: P.muted, fontSize: 13, textAlign: 'center', padding: 18, lineHeight: 19 },
  chatBubble: { maxWidth: '86%', borderRadius: 17, padding: 13, marginVertical: 5, gap: 5 },
  chatMine: { alignSelf: 'flex-end', backgroundColor: '#F0E8D8', borderBottomRightRadius: 5 },
  chatOther: { alignSelf: 'flex-start', backgroundColor: '#F6F0E4', borderBottomLeftRadius: 5 },
  chatSender: { color: P.green, fontSize: 10, fontWeight: '900' },
  chatMessage: { color: P.ink, fontSize: 14, lineHeight: 19 },
  chatTime: { color: P.muted, fontSize: 9, textAlign: 'right' },
  chatComposer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  chatInput: { flex: 1, minHeight: 50, maxHeight: 120, borderWidth: 1, borderColor: P.line, borderRadius: 16, paddingHorizontal: 15, paddingVertical: 12, color: P.ink, backgroundColor: P.white, fontSize: 15 },
  chatSend: { width: 50, height: 50, borderRadius: 16, backgroundColor: P.green, alignItems: 'center', justifyContent: 'center' },
  chatSendText: { color: P.white, fontSize: 19, fontWeight: '900' },
  avatarText: { color: P.green, fontWeight: '900', fontSize: 16 },
  map: { flexShrink: 0, backgroundColor: '#E7EDE5', zIndex: 0, elevation: 0, overflow: 'hidden' },
  mapControls: { position: 'absolute', right: 15, bottom: 17, gap: 9, alignItems: 'flex-end' },
  locateButton: { width: 50, height: 50, borderRadius: 17, backgroundColor: P.white, justifyContent: 'center', alignItems: 'center', elevation: 4, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } },
  locateButtonText: { color: P.green, fontSize: 22, fontWeight: '900' },
  mapControlRow: { flexDirection: 'column', gap: 6, alignItems: 'center' },
  mapControl: { width: 42, height: 42, borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.97)', alignItems: 'center', justifyContent: 'center', elevation: 3, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } },
  mapControlActive: { backgroundColor: P.green },
  mapControlText: { color: P.ink, fontSize: 21, lineHeight: 27, fontWeight: '800' },
  mapControlTextActive: { color: P.white },
  locateText: { color: P.green, fontSize: 22, fontWeight: '800' },
  mapLabel: { position: 'absolute', top: 12, left: 12, flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: P.white, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, elevation: 2 },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: P.green },
  mapLabelText: { color: P.ink, fontSize: 12, fontWeight: '700' },
  sheet: { flex: 1, minHeight: 180, backgroundColor: P.white, borderTopLeftRadius: 30, borderTopRightRadius: 30, marginTop: -12, zIndex: 20, elevation: 18, overflow: 'hidden' },
  sheetContent: { paddingHorizontal: 20, paddingTop: 17, paddingBottom: 32, gap: 16 },
  sheetHandleWrap: { minHeight: 32, alignItems: 'center', justifyContent: 'center', paddingBottom: 3, zIndex: 21, elevation: 2 },
  sheetHandleHint: { display: 'none' },
  sheetHandle: { width: 46, height: 5, borderRadius: 4, backgroundColor: '#D8D6D1', alignSelf: 'center', marginBottom: 3 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cityPill: { backgroundColor: P.pale, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 20 },
  cityPillText: { color: P.green, fontSize: 11, fontWeight: '800' },
  field: { minHeight: 86, flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 20, paddingVertical: 15, backgroundColor: '#FBF8F1', borderWidth: 1, borderColor: '#E8DEC9', borderRadius: 24, shadowColor: '#23382B', shadowOpacity: 0.045, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  fieldIconWrap: { width: 34, alignItems: 'center', justifyContent: 'center' },
  fieldChevron: { color: P.ink, fontSize: 27, fontWeight: '300', paddingLeft: 5 },
  fieldIcon: { color: P.green, fontSize: 16, fontWeight: '900' },
  fieldLabel: { color: P.ink, fontSize: 17, lineHeight: 23, fontWeight: '900', letterSpacing: 0 },
  fieldInput: { color: P.muted, fontSize: 15, lineHeight: 22, padding: 0, marginTop: 5, minHeight: 25 },
  connector: { height: 7, width: 1, backgroundColor: '#D8E6D6', marginLeft: 23, marginTop: -12, marginBottom: -12, zIndex: 2 },
  locateRow: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 5 },
  locateRowIcon: { color: P.green, fontSize: 18 },
  locateRowText: { color: P.green, fontSize: 13, fontWeight: '700' },
  routeMeta: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: '#F6F0E4', padding: 15, borderRadius: 16, minHeight: 58 },
  routeMetaText: { color: P.muted, fontSize: 13, lineHeight: 20, fontWeight: '700', flexShrink: 1 },
  sectionTitle: { color: P.ink, fontSize: 17, lineHeight: 24, fontWeight: '800', marginTop: 10, marginBottom: 3 },
  tariffs: { flexDirection: 'row', gap: 10, marginTop: 4 },
  tariff: { flex: 1, minHeight: 104, borderWidth: 1, borderColor: P.line, borderRadius: 20, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 7, paddingVertical: 11, gap: 7, backgroundColor: '#FBF8F1' },
  tariffSelected: { borderColor: P.gold, backgroundColor: '#F4EBD5', borderWidth: 2, shadowColor: P.gold, shadowOpacity: 0.16, shadowRadius: 7, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  tariffIcon: { color: P.green, fontSize: 22, fontWeight: '900' },
  tariffName: { color: P.ink, fontSize: 13, lineHeight: 18, fontWeight: '800', textAlign: 'center', flexShrink: 1 },
  tariffSub: { color: P.muted, fontSize: 10, lineHeight: 14, textAlign: 'center', flexShrink: 1 },
  tariffPrice: { color: P.green, fontSize: 11, fontWeight: '800' },
  networkHint: { flexDirection: 'row', alignItems: 'center', gap: 13, backgroundColor: '#EDF4EA', borderWidth: 1, borderColor: '#DCEBDD', borderRadius: 19, paddingHorizontal: 17, paddingVertical: 16 },
  networkHintIcon: { color: P.green, fontSize: 22, fontWeight: '900' },
  networkHintText: { flex: 1, color: P.ink, fontSize: 13, lineHeight: 20 },
  priceCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F6F0E4', borderRadius: 19, padding: 17, gap: 13 },
  priceTitle: { color: P.ink, fontWeight: '800', fontSize: 15, lineHeight: 21 },
  priceHint: { color: P.muted, fontSize: 12, lineHeight: 18, marginTop: 5 },
  priceValue: { color: P.green, fontWeight: '900', fontSize: 21, lineHeight: 28 },
  payRow: { flexDirection: 'row', gap: 11 },
  payOption: { flex: 1, borderWidth: 1, borderColor: P.line, borderRadius: 16, padding: 15, alignItems: 'center', gap: 7, minHeight: 74, justifyContent: 'center' },
  paySelected: { borderColor: P.green, backgroundColor: P.pale },
  payIcon: { color: P.green, fontSize: 18, fontWeight: '900' },
  payText: { color: P.ink, fontSize: 13, lineHeight: 18, fontWeight: '700', textAlign: 'center' },
  phoneInput: { borderWidth: 1, borderColor: P.line, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 15, fontSize: 15, color: P.ink, minHeight: 56 },
  disabled: { opacity: 0.45 },
  bottomNav: { minHeight: Platform.OS === 'android' ? 98 : 88, flexDirection: 'row', borderTopWidth: 1, borderColor: P.line, backgroundColor: P.white, paddingBottom: Platform.OS === 'android' ? 14 : 5, paddingTop: 10, zIndex: 30, elevation: 12 },
  navItem: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 76, paddingHorizontal: 4, paddingVertical: 7 },
  navIcon: { color: '#87938A', fontSize: 24, fontWeight: '800' },
  navLabel: { color: '#87938A', fontSize: 12, lineHeight: 17, fontWeight: '800', textAlign: 'center', flexShrink: 1 },
  navActive: { color: P.green },
  searchScreen: { flex: 1, backgroundColor: P.white },
  searchTop: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, gap: 13, minHeight: 68, borderBottomWidth: 1, borderColor: P.line },
  back: { color: P.green, fontSize: 34, lineHeight: 38 },
  searchInput: { flex: 1, fontSize: 17, color: P.ink, paddingVertical: 15, minHeight: 52 },
  clear: { color: P.muted, fontSize: 26, paddingHorizontal: 5 },
  suggestion: { flexDirection: 'row', gap: 14, alignItems: 'center', paddingHorizontal: 20, paddingVertical: 18, borderBottomWidth: 1, borderColor: '#F6F0E4', minHeight: 76 },
  suggestionIcon: { width: 44, height: 44, borderRadius: 15, backgroundColor: P.pale, alignItems: 'center', justifyContent: 'center' },
  suggestionTitle: { color: P.ink, fontSize: 16, lineHeight: 22, fontWeight: '700', flexShrink: 1 },
  suggestionSub: { color: P.muted, fontSize: 13, lineHeight: 18, marginTop: 4 },
  empty: { color: P.muted, textAlign: 'center', padding: 25, lineHeight: 21 },
  pageContent: { paddingHorizontal: 22, paddingTop: 25, gap: 18, paddingBottom: 42 },
  pageTitle: { color: P.ink, fontSize: 30, lineHeight: 38, fontWeight: '900', marginBottom: 5, letterSpacing: -0.4, flexShrink: 1 },
  emptyCard: { alignItems: 'center', padding: 32, backgroundColor: '#FFFCF6', borderRadius: 23, gap: 14 },
  emptyIcon: { color: P.green, fontSize: 38 },
  muted: { color: P.muted, fontSize: 14, lineHeight: 22, textAlign: 'center' },
  orderCard: { borderWidth: 1, borderColor: P.line, borderRadius: 21, padding: 19, gap: 14, backgroundColor: P.white },
  orderStatus: { color: P.green, fontSize: 14, lineHeight: 20, fontWeight: '900' },
  orderDate: { color: P.muted, fontSize: 12, lineHeight: 17 },
  orderAddress: { color: P.ink, fontSize: 15, lineHeight: 23, flexShrink: 1 },
  orderPrice: { color: P.ink, fontSize: 18, lineHeight: 24, fontWeight: '900' },
  cancelText: { color: P.green, fontSize: 14, lineHeight: 20, fontWeight: '800' },
  profileCard: { alignItems: 'center', backgroundColor: P.pale, borderRadius: 24, padding: 30, gap: 10 },
  profileAvatar: { width: 76, height: 76, borderRadius: 38, backgroundColor: P.white, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  profileAvatarText: { color: P.green, fontSize: 28, fontWeight: '900' },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 20, paddingHorizontal: 12, borderBottomWidth: 1, borderColor: P.line, minHeight: 68 },
  profileRowIcon: { color: P.green, fontSize: 19, width: 24 },
  profileRowText: { flex: 1, color: P.ink, fontSize: 16, lineHeight: 22, fontWeight: '700', flexShrink: 1 },
  chevron: { color: P.muted, fontSize: 22 },
  logout: { alignItems: 'center', padding: 19, marginTop: 12, minHeight: 58, justifyContent: 'center' },
  logoutText: { color: P.green, fontSize: 14, fontWeight: '800' },
  refreshText: { color: P.green, fontSize: 13, fontWeight: '800', marginBottom: 10 },
  ratingSummary: { color: P.green, fontSize: 12, fontWeight: '800' },
  rateBox: { backgroundColor: '#F6F0E4', borderWidth: 1, borderColor: '#E8DEC9', borderRadius: 18, padding: 16, gap: 11 },
  rateTitle: { color: P.ink, fontSize: 13, fontWeight: '800' },
  rateStars: { flexDirection: 'row', gap: 10 },
  rateStar: { color: '#D8E6D6', fontSize: 30 },
  rateStarActive: { color: P.gold },
  rateSubmit: { backgroundColor: P.green, paddingVertical: 11, borderRadius: 12, alignItems: 'center' },
  rateSubmitText: { color: P.white, fontSize: 13, fontWeight: '900' },
  ratingThanks: { color: P.green, fontSize: 12, fontWeight: '800' },
  ratingDriverCard: { backgroundColor: '#F6F0E4', borderColor: '#E8DEC9', borderWidth: 1, borderRadius: 16, padding: 14, gap: 5 },
  ratingDriverLabel: { color: P.muted, fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  ratingDriverValue: { color: P.green, fontSize: 24, fontWeight: '900' },
  ratingDriverCount: { color: P.muted, fontSize: 12, fontWeight: '700' },
  vehicleEditorCard: { backgroundColor: P.white, borderColor: P.line, borderWidth: 1, borderRadius: 22, padding: 18, gap: 15 },
  vehicleEditorHint: { color: P.muted, fontSize: 10, fontWeight: '700' },
  vehiclePhotoPreview: { width: '100%', height: 190, borderRadius: 17, backgroundColor: P.pale },
  vehiclePhotoPlaceholder: { width: '100%', height: 130, borderRadius: 14, backgroundColor: P.pale, alignItems: 'center', justifyContent: 'center', gap: 8 },
  vehiclePhotoIcon: { fontSize: 36 },
  vehiclePhotoPlaceholderText: { color: P.muted, fontSize: 12, fontWeight: '700' },
  vehiclePhotoButton: { borderWidth: 1, borderColor: P.green, borderRadius: 16, padding: 16, minHeight: 56, alignItems: 'center', justifyContent: 'center' },
  vehiclePhotoButtonText: { color: P.green, fontSize: 13, fontWeight: '800' },
  vehicleInputRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 11 },
  vehicleSaveButton: { backgroundColor: P.green, borderRadius: 16, padding: 17, minHeight: 56, alignItems: 'center', justifyContent: 'center' },
  vehicleSaveText: { color: P.white, fontSize: 13, fontWeight: '900' },
  passengerDriverRow: { flexDirection: 'row', alignItems: 'center', gap: 13, marginBottom: 12 },
  passengerDriverPhoto: { width: 62, height: 62, borderRadius: 31, backgroundColor: P.pale },
  passengerDriverPlaceholder: { width: 62, height: 62, borderRadius: 31, backgroundColor: P.pale, alignItems: 'center', justifyContent: 'center' },
  passengerDriverInitial: { color: P.green, fontSize: 25, fontWeight: '900' },
  passengerDriverRating: { color: P.gold, fontSize: 13, fontWeight: '900' },
  driverPhotoEditorRow: { flexDirection: 'row', alignItems: 'center', gap: 17, flexWrap: 'wrap' },
  driverPhotoPreview: { width: 92, height: 92, borderRadius: 46, backgroundColor: P.pale },
  driverPhotoPlaceholder: { width: 92, height: 92, borderRadius: 46, backgroundColor: P.pale, alignItems: 'center', justifyContent: 'center' },
  driverPhotoPlaceholderText: { fontSize: 34 },
  passengerVehiclePhoto: { width: '100%', height: 180, borderRadius: 14, marginBottom: 10, backgroundColor: P.pale }
});
