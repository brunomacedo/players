#!/usr/bin/env bash
# Junta os prints do UiParityTest (spec/conformance/ui.json desenhado pelo Compose) em
# sdks/android/build/ui-prints. O AGP já os copia do aparelho para
# player/build/outputs/connected_android_test_additional_output ao fim de connectedDebugAndroidTest.
set -uo pipefail
android="$(cd "$(dirname "$0")/.." && pwd)/sdks/android"
out="$android/build/ui-prints"
mkdir -p "$out"
find "$android/player/build/outputs" -name 'ui-*.png' -exec cp {} "$out/" \; 2>/dev/null
echo "Prints do Android em $out:"
ls "$out"
