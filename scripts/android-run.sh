#!/usr/bin/env bash
#
# Compila, instala e abre o app sample Android (sdks/android/sample) num emulador ou TV.
# Uso: pnpm android:run            (ou: bash scripts/android-run.sh)
#
# Faz sozinho:
#   - acha o Android SDK (ANDROID_SDK_ROOT, ANDROID_HOME, ~/Library/Android/sdk, ~/Android/Sdk)
#     e cria sdks/android/local.properties se faltar;
#   - escolhe um JDK 17 a 24 (Gradle do projeto) se o java do PATH não servir;
#   - usa o adb do SDK; sem aparelho ligado, sobe um AVD (de TV, se houver) e espera o boot.
#
# Variáveis opcionais: AVD (nome do AVD), ANDROID_SERIAL (aparelho a usar),
# ANDROID_SDK_ROOT/ANDROID_HOME, JAVA_HOME.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ANDROID_DIR="$ROOT/sdks/android"
APP_ID="com.players.sample"

die() { printf 'Erro: %s\n' "$*" >&2; exit 1; }
log() { printf '>> %s\n' "$*"; }

case "${1:-}" in
  -h | --help) sed -n '2,13s/^# \{0,1\}//p' "${BASH_SOURCE[0]}"; exit 0 ;;
  '') ;;
  *) die "Argumento desconhecido: $1 (use --help)" ;;
esac

# --- Android SDK -------------------------------------------------------------
find_sdk() {
  local dir
  for dir in "${ANDROID_SDK_ROOT:-}" "${ANDROID_HOME:-}" "$HOME/Library/Android/sdk" "$HOME/Android/Sdk"; do
    if [ -n "$dir" ] && [ -d "$dir/platform-tools" ]; then
      printf '%s\n' "$dir"
      return 0
    fi
  done
  return 1
}
SDK="$(find_sdk)" || die "Android SDK não encontrado. Instale pelo Android Studio (SDK Manager) ou defina ANDROID_HOME."
export ANDROID_HOME="$SDK" ANDROID_SDK_ROOT="$SDK"
ADB="$SDK/platform-tools/adb"
EMULATOR="$SDK/emulator/emulator"
[ -x "$ADB" ] || die "adb não encontrado em $ADB (instale 'Android SDK Platform-Tools' no SDK Manager)."
log "Android SDK: $SDK"

PROPS="$ANDROID_DIR/local.properties"
if ! grep -qs '^sdk.dir=' "$PROPS"; then
  printf 'sdk.dir=%s\n' "$SDK" >> "$PROPS"
  log "Criei $PROPS (sdk.dir)."
fi

# --- JDK (Gradle 8.14 roda com Java 17 a 24) ----------------------------------
java_major() {
  "$1" -version 2>&1 | awk -F'"' '/version/ { split($2, v, "."); print (v[1] == "1" ? v[2] : v[1]); exit }'
}
java_ok() {
  local major
  major="$(java_major "$1/bin/java" 2>/dev/null || true)"
  [ -n "$major" ] && [ "$major" -ge 17 ] && [ "$major" -le 24 ]
}
pick_java() {
  local candidate
  if [ -n "${JAVA_HOME:-}" ] && java_ok "$JAVA_HOME"; then printf '%s\n' "$JAVA_HOME"; return 0; fi
  if [ -x /usr/libexec/java_home ]; then
    for v in 17 21; do
      candidate="$(/usr/libexec/java_home -v "$v" 2>/dev/null || true)"
      if [ -n "$candidate" ] && java_ok "$candidate"; then printf '%s\n' "$candidate"; return 0; fi
    done
  fi
  if command -v java >/dev/null; then
    candidate="$(cd "$(dirname "$(readlink -f "$(command -v java)" 2>/dev/null || command -v java)")/.." && pwd)"
    if java_ok "$candidate"; then printf '%s\n' "$candidate"; return 0; fi
  fi
  for candidate in "/Applications/Android Studio.app/Contents/jbr/Contents/Home" "$HOME/android-studio/jbr" /opt/android-studio/jbr; do
    if java_ok "$candidate"; then printf '%s\n' "$candidate"; return 0; fi
  done
  return 1
}
JAVA_HOME="$(pick_java)" || die "JDK 17 a 24 não encontrado. Instale o JDK 17 (ex.: Temurin) ou o Android Studio."
export JAVA_HOME
log "Java: $JAVA_HOME"

# --- Aparelho -------------------------------------------------------------------
online_devices() { "$ADB" devices | awk 'NR > 1 && $2 == "device" { print $1 }'; }
booted() { [ "$("$ADB" -s "$1" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = "1" ]; }

pick_avd() {
  local avds name
  avds="$("$EMULATOR" -list-avds 2>/dev/null | grep -v '^INFO' || true)"
  [ -n "$avds" ] || return 1
  if [ -n "${AVD:-}" ]; then printf '%s\n' "$AVD"; return 0; fi
  # Prefere um AVD de TV (Android TV / Google TV).
  while IFS= read -r name; do
    if grep -qsE '^tag.id *= *(android-tv|google-tv)' "$HOME/.android/avd/$name.avd/config.ini"; then
      printf '%s\n' "$name"
      return 0
    fi
  done <<< "$avds"
  printf '%s\n' "$avds" | head -n 1
}

"$ADB" start-server >/dev/null 2>&1 || true
SERIAL="${ANDROID_SERIAL:-$(online_devices | head -n 1)}"
if [ -z "$SERIAL" ]; then
  [ -x "$EMULATOR" ] || die "Nenhum aparelho ligado e o emulador não está instalado ($EMULATOR)."
  NAME="$(pick_avd)" || die "Nenhum AVD encontrado. Crie um Android TV no Android Studio (Device Manager)."
  log "Iniciando o emulador $NAME..."
  nohup "$EMULATOR" -avd "$NAME" >/dev/null 2>&1 &
  for _ in $(seq 1 90); do
    SERIAL="$(online_devices | head -n 1)"
    [ -n "$SERIAL" ] && break
    sleep 2
  done
  [ -n "$SERIAL" ] || die "O emulador não apareceu no adb em 3 minutos."
fi
export ANDROID_SERIAL="$SERIAL"
log "Aguardando $SERIAL terminar o boot..."
for _ in $(seq 1 90); do
  booted "$SERIAL" && break
  sleep 2
done
booted "$SERIAL" || die "$SERIAL não terminou o boot em 3 minutos."

# --- Build, instalação e abertura ----------------------------------------------
log "Compilando e instalando em $SERIAL..."
(cd "$ANDROID_DIR" && ./gradlew :sample:installDebug --console=plain)
log "Abrindo o app..."
"$ADB" -s "$SERIAL" logcat -c >/dev/null 2>&1 || true
"$ADB" -s "$SERIAL" shell am start -W -n "$APP_ID/.MainActivity" >/dev/null
sleep 3
if [ -z "$("$ADB" -s "$SERIAL" shell pidof "$APP_ID" 2>/dev/null | tr -d '\r')" ]; then
  "$ADB" -s "$SERIAL" logcat -d -b crash 2>/dev/null | tail -n 40 >&2 || true
  die "O app abriu e fechou (veja o erro acima)."
fi
log "Pronto. Use as setas, OK (Enter) e Voltar (Esc) na janela do emulador."
