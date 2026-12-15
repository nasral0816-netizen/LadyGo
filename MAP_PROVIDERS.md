# LadyGo map and network architecture

## Free map stack
- Native renderer: MapLibre React Native v11, using the New Architecture supported by Expo SDK 55 / React Native 0.83.
- Vector map style and tiles: OpenFreeMap Liberty (https://tiles.openfreemap.org/styles/liberty). Public service is free, permits commercial use, requires attribution, and is provided without an SLA.
- Map data: OpenStreetMap / OpenMapTiles. MapLibre displays the provider attribution control; the app also labels OpenStreetMap and OpenFreeMap.
- No Yandex MapKit, Google Maps, Mapbox, proprietary map SDK or map-provider API key is required to build the map.
- Address search and reverse geocoding: Photon (https://photon.komoot.io). Queries are limited to twelve results, biased toward the current location, and use Russian-language output. The public Photon demo is intended for occasional use; extensive use may be throttled or blocked. For sustained commercial volume, deploy and operate a Photon instance or obtain a suitable service with an explicit usage agreement.
- Road routing: OSRM (https://router.project-osrm.org) through the authenticated Supabase Edge Function pricing-service. The client sends waypoints only; server validates returned route geometry, distance, duration and endpoint proximity before computing fare. No straight-line fallback is allowed.
- OSRM demo access is best-effort, may be withdrawn, has no uptime/latency/data-update guarantee, and must be used within its published usage policy. It is not a production SLA. For sustained commercial taxi traffic, a self-hosted OSRM instance with a current regional OSM extract and dedicated capacity is required.
- The map renderer, address lookup, and road-routing engine are separate components. Replacing the tile style does not change routing or geocoding.

## Navigation
- The separate driver navigation action can still open the official Yandex Navigator app through its deep link. This is an optional external navigation handoff only; it is not used to render maps, geocode addresses, or calculate LadyGo fares.
- If Yandex Navigator is unavailable, the action opens Yandex Maps web navigation. This does not reintroduce Yandex MapKit SDK or a paid MapKit dependency.

## Pricing authority
- The pricing Edge Function computes fare from server-generated OSRM road distance and duration, tariff, service city and approved city/route configuration.
- The mobile client never submits final distance/time as authoritative fare inputs.
- If OSRM cannot produce a valid route, quote and order creation fail closed. No approximate or straight-line fare is returned.
- Existing fare privacy and active-trip protections remain server-side in the guarded SQL functions and RLS policies.

## Network and VPN
- The app uses HTTPS for OpenFreeMap, Photon, OSRM via Supabase Edge Functions, and Supabase Auth/DB/Storage/Realtime.
- A free public provider does not guarantee reachability from every Russian carrier or without VPN. DNS filtering, TLS interception, IPv4/IPv6 paths, provider throttling, and local network restrictions must be verified on physical devices in Russia.
- No VPN requirement or VPN advisory is embedded into app logic. A network failure must surface a recoverable retry state and must not be reported as a false no-internet diagnosis.

## Build and verification limits
- @maplibre/maplibre-react-native v11 requires React Native >=0.80 and the New Architecture. This project uses React Native 0.83 and Expo SDK 55; Android must be rebuilt with the native config plugin.
- MapLibre does not run in Expo Go. Only a native APK/AAB build can verify the installed native map module.
- A successful CI build proves package compilation, not that tiles, Photon, OSRM, address suggestions or live tracking work on a real phone.
- Physical-device checks remain required for Android 9+, map tile rendering, route display, map gestures, location permissions, driver GPS tracking, address search, fare calculation, VPN and non-VPN networks, and a complete passenger/driver order lifecycle.
