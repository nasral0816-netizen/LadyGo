#!/usr/bin/env bash
set -euo pipefail

shopt -s nullglob
APKS=(android/app/build/outputs/apk/release/LadyGo.*.apk)
if [ "${#APKS[@]}" -ne 1 ]; then
  echo "Expected exactly one versioned LadyGo APK, found ${#APKS[@]}"
  printf '%s\n' "${APKS[@]}"
  exit 1
fi
APK="${APKS[0]}"

adb wait-for-device
adb logcat -c
if [ -s /tmp/ladygo-previous-release.apk ]; then
  echo "Testing upgrade from the previous stable APK before installing the new build"
  adb install /tmp/ladygo-previous-release.apk
  adb install -r "$APK"
else
  adb install "$APK"
fi
adb shell monkey -p com.ladygo.app 1
sleep 20

PID="$(adb shell pidof com.ladygo.app | tr -d '\r')"
if [ -z "$PID" ]; then
  adb logcat -d -t 2000 > /tmp/ladygo-app-logcat.txt
  tail -n 120 /tmp/ladygo-app-logcat.txt
  exit 1
fi

adb logcat -d --pid="$PID" > /tmp/ladygo-app-logcat.txt
if grep -E "FATAL EXCEPTION|Fatal signal" /tmp/ladygo-app-logcat.txt; then
  exit 1
fi

echo "APK installed and launch smoke test passed on Android API 34 emulator"
