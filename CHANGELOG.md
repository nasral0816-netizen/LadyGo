## 1.17.45 — Стабильный вход и регистрация без зависимости от одного шлюза

- Увеличен сетевой тайм-аут API до 25 секунд, чтобы медленный мобильный канал не обрывал регистрацию преждевременно.
- Вход по номеру телефона повторяет запрос через резервные официальные маршруты при сетевом сбое или временной ошибке шлюза; повторяются только безопасные запросы входа.
- Сохранены имя пакета `com.ladygo.app` и прежняя схема подписи; Android versionCode увеличен до 2000000009.

## 2.0.23 — Status crash protection, city-aware search and map clarity

- Isolate render errors on the passenger Status screen and show a retry state instead of taking down the app.
- Search Yandex addresses with city before or after the street, try both query orders, and fall back to direct geocoding when suggestions are empty.
- Disable the green Yandex traffic overlay so road traffic colors no longer blend into the LadyGo route line.

## 2.0.22 — Driver online, map loading and location address fixes

- Use a recent cached GPS fix when high-accuracy location acquisition times out while the driver goes online; report a location-permission/GPS issue separately from a server connection issue.
- Register Expo push notifications asynchronously so a slow push endpoint cannot block the shift activation after the server accepts the driver heartbeat.
- Hide the Yandex Maps loading overlay as soon as the native map reports that it is ready.
- Format GPS reverse-geocoded addresses with the street/place name first, followed by the full locality address.

## 2.0.21 — Dispatch, navigation and address fixes

- Retry pending unassigned orders when an approved driver comes online or returns after a stale GPS heartbeat.
- Keep passenger trip auto-navigation scoped to passenger mode; remove a duplicate active-trip state effect that could reset trip navigation; preserve the guarded empty Status screen.
- Make address suggestions and selected From/To fields show street/building first, then locality/region; explicit city after a comma takes precedence, otherwise use current or cached GPS without a hardcoded city fallback. Saved-place labels stay separate.
- Retry Expo driver push-token registration when the driver goes online if the login-time registration did not complete.
- Open the native Yandex Navigator route directly with pickup/destination coordinates; fall back to Yandex Maps with the same route.
- Preserve Android package and signing identity while incrementing versionCode to 111 for safe installation over 2.0.20.

# LadyGo — журнал изменений

## 2.0.0 — Grand Redesign: новая визуальная система и интерфейсы всех ролей

- Создан отдельный модуль переиспользуемых компонентов LadyGo UI: заголовки экранов, заголовки секций, карточки поверхностей, метрики, статусные бейджи и плитки иконок.
- Обновлены пассажирский экран заказа, нижняя панель маршрута, быстрые избранные адреса, выбор тарифов, карточки оплаты и состояния расчёта.
- Обновлены экраны поездок, истории, уведомлений, профиля, поддержки и анкеты водителя; формы и списки получили единый ритм, отступы и поверхности.
- Водительская панель получила карту Яндекс на основном экране, новые метрики, переработанный переключатель смены, карточки заказов и оформление данных автомобиля.
- Административная панель получила новые метрики, структурированную шапку и обновлённые карточки заявок, водителей, заказов и обращений.
- Добавлены быстрые переходы к избранным адресам и отдельный экран настроек с реальным состоянием разрешений уведомлений, геолокации и камеры; системные настройки Android открываются отдельным действием.
- Нижняя навигация получила отдельное активное состояние и улучшенные области нажатия.
- Сохранены три тарифа, существующие сценарии заказа/назначения/поездки, Supabase Auth/RLS/Realtime, серверный расчёт цены, Яндекс MapKit и действующая подпись Android.
- Версия приложения 2.0.0, Android versionCode 90; package name com.ladygo.app, minSdk 28 и arm64 ABI сохраняются.

### Проверки и ограничения

- Требуется успешное прохождение smoke checks и Android Release build в GitHub Actions.
- Визуальная проверка на физических Android-устройствах, установка поверх предыдущего релиза и полный end-to-end заказ требуют отдельного теста на устройстве.
- Расчёт цены использует маршрут, построенный нативным Яндекс MapKit; ключ Geoapify не нужен. Для карты в APK нужен сохранённый YANDEX_MAPKIT_API_KEY.


## 1.7.2 — маршрутизация Яндекс MapKit и фундамент LadyGo 2.0

- Расчёт автомобильного маршрута пассажира и водителя переведён на нативный `findRoutes()` из `expo-yandex-mapkit` (flavor `full`).
- Удалена серверная зависимость от `GEOAPIFY_API_KEY`; Geoapify и OpenStreetMap больше не используются для маршрутизации или атрибуции.
- Supabase Edge Function проверяет координаты, расстояние, длительность и соответствие начала/конца маршрута выбранным адресам, затем рассчитывает цену и выдаёт пользовательский токен.
- Ошибки Edge Functions теперь извлекаются из JSON-ответа и не маскируются общим сообщением об отсутствии интернета.
- Добавлена централизованная дизайн-система LadyGo 2.0: фирменные цвета, типографика, отступы, размеры касаний, скругления, тени и motion-токены.
- Сохранены три тарифа, Supabase Auth/RLS/Realtime, создание заказа через серверный RPC, диспетчеризация, package name и сертификат подписи.
- Android versionCode 89; package name `com.ladygo.app`, minSdk 28 и arm64 ABI сохраняются.

### Проверки и ограничения

- Автоматические smoke/type checks и release APK должны пройти в CI перед публикацией.
- Построение маршрута требует рабочего ключа Yandex MapKit и доступности сервиса Яндекса на устройстве.
- Проверка реальной поездки, установки на физическом телефоне и работы карты в сетях без VPN требует отдельного теста на устройстве.

## 1.7.0 — стабильный запуск и оптимизация Android

- Android versionCode увеличен до 87; package name `com.ladygo.app` и проверка прежнего сертификата подписи сохранены.
- Запуск больше не удерживает экран загрузки при зависшем или отклонённом запросе восстановления сессии: начальная проверка авторизации ограничена 7 секундами.
- Обработчик `onAuthStateChange` сделан синхронным; загрузка профиля переносится за пределы блокировки Supabase Auth.
- Production APK собирается только для `arm64-v8a` (32-битные и x86 ABI исключены) и включает R8/resource shrinking.
- CI публикует фактический размер нового APK и сравнение с базовым APK 1.6.8 (229 816 053 байта); экономия не подменяется целевым обещанием.

### Проверки, которые остаются обязательными

- Установка и обновление на реальных Android-устройствах, включая проверку сохранения подписи.
- Реальные сценарии Auth, заказа и поездки с пассажиром и водителем.
- Проверка Яндекс MapKit и сетевых запросов без VPN на российских Wi-Fi и мобильных сетях.
- Сравнение фактического размера APK после сборки и проверка работы R8 на всех критичных сценариях.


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
- Зафиксирован минимальный Android API 28 (Android 9) через `expo-build-properties`; релизный workflow отклоняет APK с minSdk ниже 28.

## 1.6.8 — зелёный интерфейс и переход на Яндекс Карты

- Обновлена общая визуальная система пассажира, водителя, профиля, авторизации и администратора: зелёная, белая и графитовая палитра.
- Переработаны панель заказа, поля маршрута, карточки тарифов, основная кнопка и нижняя навигация.
- Удалены MapLibre/OpenFreeMap из нативного экрана карты и зависимостей. Нативная карта использует только Yandex MapKit и показывает явное состояние ошибки с повторной загрузкой.
- Поиск и обратное геокодирование адресов переведены на Yandex MapKit; по умолчанию результаты ориентированы на КМВ.
- Разрешение камеры запрашивается только после нажатия водителем «Сделать фото»; при постоянном запрете предлагается открыть настройки Android.
- Идентификатор Android-пакета сохранён: `com.ladygo.app`; версия 1.6.8, versionCode 86.
- Серверный `pricing-service` переведён на официальный Yandex Router API; исходники и развёрнутая Edge Function используют `YANDEX_ROUTER_API_KEY`.
- Ограничены таймауты и повторные попытки безопасных Supabase-чтений; изменяющие запросы автоматически не повторяются.
- Удалён прямой вызов клиентом RPC диспетчеризации, доступной только service_role; диспетчеризация остаётся на стороне триггеров базы данных.

### Что ещё необходимо проверить перед публичным релизом

- Успешный реальный ответ Yandex Router API с ключом и разрешённым тарифом.
- Установка и обновление APK на физических Android-устройствах.
- Полный сценарий заказа пассажиром, принятия водителем и завершения поездки.
- Доступность карты и сетевых сервисов без VPN на российских мобильных сетях и домашнем Wi-Fi; без таких испытаний обещать работу без VPN нельзя.
- Обновление сайта загрузки на Cloudflare Pages после публикации релиза.

Публичная публикация APK выполняется только после прохождения release gate: ключ Router API в GitHub, готовность развёрнутой Supabase Edge Function и подтверждение `SUPABASE_YANDEX_ROUTER_READY=true`.
