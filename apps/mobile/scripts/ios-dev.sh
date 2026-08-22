#!/usr/bin/env bash
# Boot an iOS Simulator, wait until ready, then run `tauri ios:dev`.
# Avoids: simctl install → "Unable to lookup in current state: Shutdown" (code 149/405).
#
# Also pins TMPDIR + patches the Xcode Build Rust Code phase (same as ios-build.sh)
# so xcode-script can reach the CLI options WebSocket. Without that, builds fail with:
#   failed to build WebSocket client … Connection refused
set -euo pipefail

PREFERRED_NAME="${1:-${IOS_SIMULATOR:-}}"

# Match "Name (" so "iPhone 17 Pro" does not also hit "iPhone 17 Pro Max".
simctl_udid_for_name() {
  local name="$1"
  xcrun simctl list devices available \
    | awk -v name="$name" '
        index($0, name " (") && $0 ~ /\([0-9A-Fa-f-]{36}\)/ {
          if (match($0, /\([0-9A-Fa-f-]{36}\)/)) {
            print substr($0, RSTART + 1, RLENGTH - 2)
            exit
          }
        }
      '
}

# First available iPhone, preferring * Pro Max.
simctl_pick_iphone() {
  xcrun simctl list devices available \
    | awk '
        $0 ~ /iPhone/ && $0 ~ /\([0-9A-Fa-f-]{36}\)/ {
          name = $0
          sub(/^[[:space:]]+/, "", name)
          sub(/ \([0-9A-Fa-f-]{36}\).*/, "", name)
          if (match($0, /\([0-9A-Fa-f-]{36}\)/)) {
            udid = substr($0, RSTART + 1, RLENGTH - 2)
            if (name ~ /Pro Max/) { print name "\t" udid; found = 1; exit }
            if (!fallback) { fallback_name = name; fallback_udid = udid; fallback = 1 }
          }
        }
        END {
          if (!found && fallback) print fallback_name "\t" fallback_udid
        }
      '
}

DEVICE_NAME=""
udid=""

if [[ -n "${PREFERRED_NAME}" ]]; then
  udid="$(simctl_udid_for_name "$PREFERRED_NAME")"
  if [[ -n "${udid}" ]]; then
    DEVICE_NAME="$PREFERRED_NAME"
  else
    echo "warning: no available simulator named \"${PREFERRED_NAME}\"; picking an iPhone" >&2
  fi
fi

if [[ -z "${udid}" ]]; then
  picked="$(simctl_pick_iphone)"
  if [[ -z "${picked}" ]]; then
    echo "error: no available iPhone simulator" >&2
    echo "List with: xcrun simctl list devices available" >&2
    exit 1
  fi
  DEVICE_NAME="${picked%%$'\t'*}"
  udid="${picked#*$'\t'}"
fi

state="$(xcrun simctl list devices | awk -v id="$udid" 'index($0, id) { print; exit }')"
if [[ "$state" != *"(Booted)"* ]]; then
  echo "Booting simulator: ${DEVICE_NAME} (${udid})"
  xcrun simctl boot "$udid" 2>/dev/null || true
  xcrun simctl bootstatus "$udid" -b
  open -a Simulator --args -CurrentDeviceUDID "$udid" 2>/dev/null || true
else
  echo "Simulator already booted: ${DEVICE_NAME} (${udid})"
fi

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
# shellcheck source=ios-prepare-xcode.sh
source "$SCRIPT_DIR/ios-prepare-xcode.sh"

shift || true
echo "Running: bunx tauri ios dev ${DEVICE_NAME} $*"
exec bunx tauri ios dev "$DEVICE_NAME" "$@"
