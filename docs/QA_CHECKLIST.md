# LadyGo QA checklist

This checklist distinguishes automated source checks from real-device and role-based integration tests. A successful APK build proves compilation only; it does not prove that GPS, push delivery, database authorization, or a full trip works on physical devices.

## Automated checks
Run `npm run test:smoke`. It verifies core source-level contracts:
- the three agreed tariffs are the only passenger tariff choices;
- Android package id remains `com.ladygo.app`;
- quote and order creation use the pricing service;
- notification inbox reads and marks notifications;
- address search is biased to the current pickup coordinates;
- incoming-offer timer and duplicate-offer guard exist;
- driver order cards do not display fare values.

## Passenger test account
- Sign in and sign out; restart the app and confirm the session restores.
- Deny location permission, then grant it; verify manual pickup entry still works.
- Search a nearby address and a distant address; confirm results are relevant to the selected pickup.
- Set pickup and destination; verify route, distance, duration, arrival estimate, tariff and price.
- Change each tariff; confirm a fresh quote is fetched and the displayed fare updates.
- Change route after quoting; verify the old quote cannot be submitted.
- Create one order; tap submit repeatedly and confirm only one active order exists.
- Cancel an unassigned order; verify status/history/notifications update.
- Accepting/arriving/starting/completing a test trip must update passenger status and driver location.
- Rate only a completed trip; confirm duplicate ratings are rejected.
- Verify support ticket creation, refresh, and admin reply visibility.

## Driver test account
- Submit application; confirm it remains pending until admin review.
- Approve in admin; confirm driver role/profile and vehicle data are created.
- Deny GPS/notification permission; verify clear explanation and no false online state.
- Go online with GPS; verify fresh coordinates are saved before online status.
- Receive exactly one offer; verify sound/vibration, 15-second countdown, accept slider and reject action.
- Let offer expire and reject an offer; verify next eligible driver is selected.
- Confirm driver cannot see fare in incoming offer or order list.
- Accept, arrive, start and complete; verify each state transition and passenger updates.
- Try to go offline during an active trip; verify the operation is blocked with an explanation.
- Freeze driver as admin; verify driver cannot go online or accept offers; unfreeze and retest.
- Verify trip navigation and location freshness after app background/foreground transitions.

## Admin test account
- Review/approve/reject driver applications; verify status and audit trail.
- See online, stale, busy, offline and frozen drivers distinctly.
- Freeze/unfreeze one driver; verify other drivers are unaffected.
- Review orders, support tickets and account roles; test report period boundaries.
- Confirm non-admin accounts cannot access admin RPC results or mutate admin settings.

## Security / data isolation
- Passenger A must not read Passenger B orders, tickets, saved places, notifications or private trip messages.
- Driver A must not read Driver B offers, assigned orders, push tokens or trip contacts.
- Driver may access passenger/driver contact data only for the assigned active trip and only while the contact lease is valid.
- Non-admin must not list drivers' private location or freeze records.
- Verify every exposed public table has RLS enabled and inspect all SECURITY DEFINER RPCs for explicit caller/ownership checks.
- Never run end-to-end order creation against production users or production dispatch without a dedicated test environment.

## Device matrix
- Narrow Android (360 dp width), typical Android (393 dp), large Android, large font/display scaling.
- Keyboard open/closed on driver application, support, login, and vehicle editor.
- Gesture navigation and 3-button navigation; status-bar and bottom safe-area insets.
- Cold start, app resume, network loss/recovery, denied permissions, background location, push tap.
- Map and route rendering with GPS on/off and intermittent network.

## Not yet verifiable by CI alone
Physical-device push sound/vibration, background GPS reliability, actual driver dispatch timing, live route quality, and the complete two-account trip cycle require at least one passenger and one approved driver test account on separate devices. Use a staging Supabase project for those tests.


## Dependency audit — 2026-12-08

- CI uses Node.js 22 and Expo SDK 55; `expo-doctor` and Android bundle export passed.
- npm audit reports 21 advisories in the resolved dependency tree: 18 moderate and 3 high, with no critical findings.
- The high findings include Expo CLI / Zod dependency paths. The current audit's suggested automatic fixes downgrade Expo to 52 or require a React Native major upgrade; these are not safe one-command fixes for the current SDK 55 / React Native 0.83 app and native map libraries.
- Deprecated transitive packages include `inflight@1.0.6`, `rimraf@3.0.2`, and `glob@7.2.3`.
- Do not run `npm audit fix --force` against this app without a planned Expo SDK / React Native compatibility upgrade and device QA.
- CI now generates and commits a lockfile; subsequent builds should use `npm ci` for repeatable dependency resolution.
