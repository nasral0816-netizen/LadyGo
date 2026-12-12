# LadyGo — журнал изменений

## 6.9.2

- Обновлена визуальная система: тёмно-зелёный #176344, золотой #C79A38, песочный #F6F0E4.
- В выборе поездки доступны три услуги: Женский, Детский и Доставка. Внутренние tariff ID сохранены для совместимости с серверным расчётом.
- Карта получила анимированное изменение высоты и рабочий жест на ручке нижней панели.
- Нижняя панель размещается поверх карты с отдельным elevation/zIndex.
- Добавлена эмблема LadyGo без подписи «Такси в Кисловодске»; CI генерирует обычную и адаптивную иконки Android.
- Обновлены Android theme colors и splash screen.

### Ограничения проверки

Сборка APK и проверка на реальном Android должны быть подтверждены GitHub Actions и устройством. Этот changelog сам по себе не означает, что end-to-end поездка была проверена.


## 1.6.7.8

- Телефон для связи, введённый при оформлении поездки, теперь передаётся в защищённый серверный сценарий создания заказа.
- Удалено неподтверждённое обещание, что все сетевые сервисы и карты всегда работают без VPN; подсказка объясняет, что загрузка карты зависит от доступности сети.
- Android versionCode увеличен до 85; package name и схема подписи не меняются.

- Зафиксирован минимальный Android API 28 (Android 9) через `expo-build-properties`; релизный workflow теперь отклоняет APK с minSdk ниже 28.


## 1.6.8 — Green interface and Yandex map migration (in progress)

- Updated the shared passenger, driver, profile, authentication and administrator visual system to a cleaner green, white and graphite palette with compact rounded cards and controls.
- Reworked the passenger booking sheet, route fields, tariff cards, primary action and bottom navigation styling.
- Removed MapLibre/OpenFreeMap from the native map screen and package dependencies. The map now uses Yandex MapKit only and presents an explicit retry state instead of silently switching providers.
- Forward and reverse address lookup now use Yandex MapKit search/geocoding, with KMV-biased results by default.
- Camera permission is requested from the driver's explicit “Сделать фото” action; permanently denied permission offers a direct route to Android app settings.
- Android package identity remains `com.ladygo.app`; version advanced to 1.6.8 / versionCode 86.

### Remaining before calling 1.6.8 complete
- The server-side `pricing-service` still uses OSRM-compatible route providers. A Yandex Router API key is a separate product credential from the MapKit key; the server routing migration must wait until that credential and plan are confirmed.
- VPN-free behavior cannot be certified without physical-device tests on Russian mobile carriers and home Wi-Fi.
- End-to-end passenger/driver/admin flows, installation/update and the Render download site still require verification.


- Replaced the pricing-service source's OSRM/OpenStreetMap route providers and straight-line estimate with the official Yandex Router API. Server-side fare calculation and quote validation remain authoritative.
- Public release is intentionally gated until `YANDEX_ROUTER_API_KEY` is set in GitHub and Supabase, the Edge Function is redeployed, and `SUPABASE_YANDEX_ROUTER_READY=true` is confirmed.
- Added bounded timeout and one retry for safe Supabase reads; mutation requests are never automatically replayed.
- Removed the passenger client's direct call to the service-role-only dispatch RPC; database triggers remain responsible for dispatch.
