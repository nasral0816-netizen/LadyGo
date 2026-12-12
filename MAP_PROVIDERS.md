# LadyGo map providers (1.6.7.6)

## Native map rendering
- Primary renderer: Yandex MapKit (`expo-yandex-mapkit`) with the build-time `YANDEX_MAPKIT_API_KEY`.
- Fallback renderer: MapLibre Native (`@maplibre/maplibre-react-native`) using the configured OpenFreeMap Liberty style at `https://tiles.openfreemap.org/styles/liberty`.
- The app waits for Yandex map-load statistics and switches to MapLibre if Yandex reports an empty map or does not finish loading. If both renderers fail, the screen shows a retry action and leaves manual address entry available.
- The MapLibre map keeps route geometry and pickup, destination, and driver markers. Attribution is enabled.

## Address search and routing
- Primary address lookup and driving route calculation use Yandex MapKit. Address search has a 6.5-second timeout and falls back to Photon with a 350 km proximity bias; explicit KMV city searches are allowed outside that radius.
- Reverse geocoding uses the Android/iOS native geocoder first, then Photon, then Nominatim as a fallback.
- Server-side quote distance/time calculation uses OSRM-compatible routing providers and explicitly marks its straight-line fallback as approximate.
- All public OpenStreetMap-derived services have usage policies, rate limits, and no uptime guarantee. Production traffic should use a contracted provider or self-hosted infrastructure.

## Build configuration
- `YANDEX_MAPKIT_API_KEY` is required at build time and injected through `app.config.js`; it is not stored in the repository.
- `GEOAPIFY_API_KEY` and `PROTOMAPS_STYLE_URL` are optional legacy build inputs and are not required for the native Yandex/MapLibre fallback path.
- The MapLibre native package v11 requires React Native's New Architecture and React Native >= 0.80. LadyGo uses Expo SDK 55 / React Native 0.83.

## Verification boundary
A successful build and non-empty Yandex key do not prove that tiles are reachable from Russian mobile networks. The primary/fallback sequence must still be verified on physical Android devices using Russian mobile data and home Wi-Fi without VPN. The public OpenFreeMap endpoint is a fallback, not an SLA-backed production guarantee.
