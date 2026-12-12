# LadyGo map architecture (1.6.8)

## Native map renderer and geocoding
- Production map renderer: Yandex MapKit Mobile SDK through `expo-yandex-mapkit`.
- MapLibre Native and OpenFreeMap have been removed from the production dependency graph and native map screen.
- Forward address lookup uses Yandex MapKit `geocodeAddress`; reverse lookup uses Yandex MapKit `searchPoint`.
- Address lookup is biased to the KMV bounding box unless the user explicitly names another city.
- If Yandex MapKit fails to load, the app shows a retry state and keeps manual address entry available. It does not silently switch to another provider.

## Server routing — migration still required
- Passenger price quotes and driver route geometry remain server-authoritative through the authenticated `pricing-service` Edge Function.
- That function still calls public OSRM-compatible routing services. This is not yet a Yandex-only routing stack.
- Yandex's server-side Router API is a separate product: it requires a key for the “API Получения деталей маршрута” package and an enabled tariff. Official quick start: https://yandex.ru/maps-api/docs/router-api/quickstart.html; tariff page: https://yandex.ru/maps-api/products/router-api. Before replacing the server router, provision and validate a dedicated Router API key. Do not assume the mobile MapKit key authorizes Router API requests.
- The mobile MapKit Full SDK also exposes native route-building methods, but client-only route data cannot replace server-authoritative price calculation. Confirm the MapKit license terms before enabling driver route guidance; Yandex documents restrictions for free tariffs at https://yandex.ru/routing/mapsapi/mapkit.
- Preserve quote ownership, expiry, route matching, server-side price calculation and atomic order creation when migrating routing. Do not replace server-authoritative pricing with client-only route results.

## Camera permissions
- Camera permission is requested only inside the user-triggered `uploadApplicationPhoto` action after the user presses the photo button.
- Android CAMERA permission is declared; Expo ImagePicker config supplies the localized permission explanation.
- If Android has permanently denied camera access, the app offers a direct action to open system app settings.

## Build and verification
- `YANDEX_MAPKIT_API_KEY` is injected at build time through `app.config.js`; it is not committed to the repository.
- The MapKit Full flavor is enabled for Yandex geocoding/search.
- A successful build and non-empty API key do not prove reachability from Russian carrier networks. VPN-free operation still requires physical-device checks on Russian mobile data and home Wi-Fi, including DNS, TLS, IPv4/IPv6, Supabase Auth/Realtime/Edge Functions and Yandex tile loading.
