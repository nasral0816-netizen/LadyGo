#!/usr/bin/env bash
set -euo pipefail

APK="android/app/build/outputs/apk/release/LadyGo.${APP_VERSION:-6.9.20}.apk"
if [ ! -s "$APK" ]; then
  echo "APK not found or empty: $APK"
  exit 1
fi

adb wait-for-device
adb logcat -c
adb install -r "$APK"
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
