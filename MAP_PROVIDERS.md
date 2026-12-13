# LadyGo map and network architecture (2.0.12)

## Map renderer and address search
- Production Android map renderer: official Yandex MapKit Mobile SDK through `expo-yandex-mapkit`.
- Production map renderer does not use MapLibre, OpenStreetMap, Google Maps, Photon, Android Geocoder or any alternate map provider.
- Forward address lookup uses Yandex MapKit `geocodeAddress`; reverse lookup uses Yandex MapKit `searchPoint`.
- Address lookup is biased to the KMV bounding box unless the user explicitly names another city.
- If Yandex geocoding is unavailable, the app returns an empty search result or asks the user to refine the point. It does not silently switch providers.
- If Yandex MapKit fails to load, the app shows a retry state and keeps manual address entry available.

## Road routes and fare authority — audit finding
- The passenger and driver clients currently obtain road routes using the native Yandex MapKit `findRoutes` API.
- The passenger and driver clients obtain driving routes from native Yandex MapKit. The pricing Edge Function validates route geometry, distance, duration and endpoint proximity, then calculates the fare server-side and binds the quote to the passenger, tariff, route coordinates and expiry.
- The pricing validator accepts long intercity routes up to 10,000 km and 7 days; the previous 1,000 km / 24-hour ceiling incorrectly rejected long domestic routes such as Kislovodsk–Moscow.
- **Coverage limitation:** Yandex's published Router API coverage is Russia, selected CIS countries and Turkey; it does not provide a supported global driving route to the USA. A Kislovodsk-to-USA trip also has no continuous road route across the ocean, so it must not be assigned a fictitious car distance or taxi fare. Global road routing within supported road networks requires a separate licensed global routing provider; air/ferry legs need a different trip type and pricing model.
- The official Yandex Router API is not yet independently integrated server-side. Current route metrics and geometry originate from native MapKit on the client and are validated for plausibility by the server. Do not silently substitute OSRM, OpenStreetMap or straight-line distance.

## Supabase network transport
- The mobile client connects directly to the configured Supabase project URL over HTTPS for Auth, REST, Storage, Edge Functions and Realtime.
- The mobile client does not use the Render APK gateway as a Supabase proxy or network fallback.
- The Render service may remain the APK download host; it is not part of the app's Supabase request path.
- Bounded request timeouts and a single retry are used only for safe reads and password-token requests. Signup and other mutations are not automatically replayed.
- A successful CI request proves only that Supabase is reachable from the GitHub runner. It does not prove availability on Russian Wi-Fi or mobile carriers.

## Authentication — audit finding
- The current app implements password authentication using a phone-derived technical email alias for most phone accounts, with compatibility handling for legacy accounts.
- A production SMS OTP flow is not implemented in the current client. Enabling it requires a configured and tested Supabase Auth SMS provider and a migration plan that preserves existing Auth user IDs and passwords. Do not replace the current sign-in flow until that provider is configured and end-to-end tested.

## Pricing configuration verified in production
- Kislovodsk `economy` («Женский») tariff is active with a 150 ₽ minimum fare.
- Kislovodsk ↔ Pyatigorsk `economy` fixed-route fare is active at 1,300 ₽ in both directions.
- Active city tariff configurations and service-city centres are present for Kislovodsk, Pyatigorsk, Essentuki, Mineralnye Vody and Stavropol; Zheleznovodsk is present in service-city detection.
- Do not change production prices without a separate approved tariff decision and scenario tests.

## Supabase security audit
- RLS is enabled on the inspected production public tables.
- The Supabase linter reports 21 `SECURITY DEFINER` functions executable by `authenticated`. A read-only audit found no `anon` EXECUTE grants on the inspected functions; functions with user-facing grants must continue to enforce ownership or admin authorization internally. Do not revoke them in bulk.
- Supabase Auth leaked-password protection is currently disabled; enabling it requires a deliberate review of its effect on existing password flows.
- Production Vault currently contains the push webhook secret only. Do not expose or print secret values.

## Build and verification limits
- `YANDEX_MAPKIT_API_KEY` is injected at build time through the GitHub Actions secret and is not committed to the repository.
- The MapKit Full flavor is enabled for Yandex geocoding/search.
- A successful build, a non-empty key, and CI reachability do not prove tile loading, route quality, SMS delivery, push delivery or VPN-free operation in Russia.
- VPN-free production verification still requires physical-device checks on Russian mobile data and home Wi-Fi, including DNS, IPv4/IPv6, TLS, Supabase Auth/Realtime/Edge Functions, Yandex map tiles, address search and a complete passenger/driver order cycle.
