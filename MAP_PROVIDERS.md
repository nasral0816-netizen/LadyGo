# LadyGo map architecture (2.0.2)

## Native map renderer and geocoding
- Production map renderer: Yandex MapKit Mobile SDK through `expo-yandex-mapkit`.
- MapLibre Native and OpenFreeMap have been removed from the production dependency graph and native map screen.
- Forward address lookup uses Yandex MapKit `geocodeAddress`; reverse lookup uses Yandex MapKit `searchPoint`.
- Address lookup is biased to the KMV bounding box unless the user explicitly names another city.
- If Yandex MapKit fails to load, the app shows a retry state and keeps manual address entry available. It does not silently switch to another provider.

## Server routing
- The pricing-service source now uses only the official Yandex Router API endpoint `https://api.routing.yandex.net/v2/route` for server-authoritative route distance, duration and geometry.
- The service reads the secret `YANDEX_ROUTER_API_KEY`; it does not fall back to OSRM, OpenStreetMap or straight-line estimates. If the key is absent or the service is unavailable, quote calculation returns a clear service error instead of fabricating a route.
- The deployed Supabase Edge Function must be redeployed after `YANDEX_ROUTER_API_KEY` is added to Supabase Edge Function Secrets. Add the same key to GitHub Actions Secrets and set `SUPABASE_YANDEX_ROUTER_READY=true` only after the Edge Function has been redeployed and verified; the release gate requires both confirmations.
- Yandex Router API key setup and request format: https://yandex.ru/maps-api/docs/router-api/quickstart.html and https://yandex.ru/maps-api/docs/router-api/request.html. The route details product has its own tariff: https://yandex.ru/maps-api/products/router-api.
- The Android release workflow deliberately withholds public release publication until the Router API key and Yandex-only server route implementation are both present.
- The client cannot be the authority for fare calculation: price quotes continue to be calculated by the server, with existing quote ownership, expiry, route matching and atomic order creation preserved.

## Camera permissions
- Camera permission is requested only inside the user-triggered `uploadApplicationPhoto` action after the user presses the photo button.
- Android CAMERA permission is declared; Expo ImagePicker config supplies the localized permission explanation.
- If Android has permanently denied camera access, the app offers a direct action to open system app settings.

## Build and verification
- `YANDEX_MAPKIT_API_KEY` is injected at build time through `app.config.js`; it is not committed to the repository.
- The MapKit Full flavor is enabled for Yandex geocoding/search.
- A successful build and non-empty API key do not prove reachability from Russian carrier networks. VPN-free operation still requires physical-device checks on Russian mobile data and home Wi-Fi, including DNS, TLS, IPv4/IPv6, Supabase Auth/Realtime/Edge Functions and Yandex tile loading.

## Address and performance safeguards (2.0.2)
- Reverse geocoding tries Yandex MapKit first, then Android's native geocoder. If neither returns a usable address, the UI asks the passenger to refine the point instead of displaying raw coordinates as an address.
- Forward address search uses the Yandex geocoder first and the device geocoder as a fallback, while retaining the KMV geographic bounds unless another city is explicitly requested.
- The map becomes interactive on the native SDK ready callback; camera movement ignores small GPS heartbeats to reduce jitter.
- Passenger order polling is a 12-second fallback behind Realtime, not a 2-second continuous refresh.

## VPN-resilient Supabase transport (2.0.2)
- The mobile client uses the existing LadyGo Render gateway at `https://ladygo-apk-gateway.onrender.com/supabase` for Supabase Auth, PostgREST, Storage and Edge Functions.
- The gateway forwards only the project's public API prefixes to the fixed Supabase origin; it does not accept arbitrary upstream hosts or expose a service-role key.
- Supabase Realtime WebSocket upgrades are tunneled through the same gateway. Signed driver media URLs are rewritten to the gateway host.
- The client sends a non-blocking health request on startup to wake the existing free gateway before login; cold starts can still add latency after idle periods.
