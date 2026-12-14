#!/usr/bin/env bash
# Copia do emulador os prints do UiParityTest (spec/conformance/ui.json desenhado pelo Compose)
# para sdks/android/build/ui-prints. Usado pela CI; roda também local com um emulador ligado.
set -uo pipefail
out="$(cd "$(dirname "$0")/.." && pwd)/sdks/android/build/ui-prints"
mkdir -p "$out"
files=$(adb shell ls /data/local/tmp/players-ui/ 2>/dev/null | tr -d '\r')
for f in $files; do
  adb pull "/data/local/tmp/players-ui/$f" "$out/$f" >/dev/null
done
echo "Prints do Android em $out:"
ls "$out"
