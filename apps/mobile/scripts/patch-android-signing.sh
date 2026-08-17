#!/usr/bin/env bash
# Configure release APK signing for the generated Android project.
# Android signing is applied by `scripts/patch-android-signing.sh` (see
# signing/README.md). Prefer ANDROID_KEY_* secrets; else committed sideload.p12.
#
# Safe to re-run after `tauri android init` (gen/ is gitignored).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
GEN_ANDROID="$ROOT/src-tauri/gen/android"
GRADLE="$GEN_ANDROID/app/build.gradle.kts"
PROPS="$GEN_ANDROID/keystore.properties"
SIDELOAD_STORE="$ROOT/signing/sideload.p12"
MARKER='// dataexplorer-android-signing'

if [[ ! -f "$GRADLE" ]]; then
  echo "skip Android signing patch: $GRADLE missing (run tauri android init first)" >&2
  exit 0
fi

write_keystore_properties() {
  local store_file="$1" password="$2" alias="$3" store_type="$4"
  DE_KS_STORE="$store_file" DE_KS_PASS="$password" DE_KS_ALIAS="$alias" DE_KS_TYPE="$store_type" \
    python3 - "$PROPS" <<'PY'
from pathlib import Path
import os, sys

def escape(value: str) -> str:
    out = []
    for i, ch in enumerate(value):
        if ch == "\\":
            out.append("\\\\")
        elif ch == "\n":
            out.append("\\n")
        elif ch == "\r":
            out.append("\\r")
        elif ch == "\t":
            out.append("\\t")
        elif ch in ":=#!" or (i == 0 and ch in " \t\f"):
            out.append("\\" + ch)
        else:
            out.append(ch)
    return "".join(out)

Path(sys.argv[1]).write_text(
    "password=" + escape(os.environ["DE_KS_PASS"]) + "\n"
    "keyAlias=" + escape(os.environ["DE_KS_ALIAS"]) + "\n"
    "storeFile=" + escape(os.environ["DE_KS_STORE"]) + "\n"
    "storeType=" + escape(os.environ["DE_KS_TYPE"]) + "\n",
    encoding="latin-1",
)
print(f"wrote {sys.argv[1]}")
PY
}

detect_store_type() {
  python3 - "$1" <<'PY'
from pathlib import Path
import sys
data = Path(sys.argv[1]).read_bytes()[:8]
print("jks" if data.startswith(bytes.fromhex("feedfeed")) else "pkcs12")
PY
}

keystore_unlocks() {
  local store_file="$1" password="$2" alias="$3" store_type="$4"
  if [[ "$store_type" == "pkcs12" ]] && command -v openssl >/dev/null 2>&1; then
    if DE_P12_PASS="$password" openssl pkcs12 -in "$store_file" -nokeys -passin env:DE_P12_PASS >/dev/null 2>&1; then
      return 0
    fi
    return 1
  fi
  if command -v keytool >/dev/null 2>&1; then
    keytool -list -keystore "$store_file" -storetype "$store_type" \
      -storepass "$password" -alias "$alias" >/dev/null 2>&1
    return $?
  fi
  echo "warning: neither openssl nor keytool available to verify the keystore" >&2
  return 0
}

# Trim CR/newlines that often sneak into GitHub secret paste. Do not strip
# interior spaces from the password.
ANDROID_KEY_BASE64="$(printf '%s' "${ANDROID_KEY_BASE64:-}" | tr -d '\r\n[:space:]')"
ANDROID_KEY_ALIAS="$(printf '%s' "${ANDROID_KEY_ALIAS:-}" | tr -d '\r\n' | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')"
ANDROID_KEY_PASSWORD="$(printf '%s' "${ANDROID_KEY_PASSWORD:-}" | tr -d '\r')"
ANDROID_KEY_PASSWORD="${ANDROID_KEY_PASSWORD%$'\n'}"

if [[ ! -f "$PROPS" ]]; then
  used_private=0
  if [[ -n "$ANDROID_KEY_BASE64" && -n "$ANDROID_KEY_ALIAS" && -n "$ANDROID_KEY_PASSWORD" ]]; then
    STORE_PATH="${RUNNER_TEMP:-/tmp}/dataexplorer-android-upload.p12"
    python3 - "$STORE_PATH" "$ANDROID_KEY_BASE64" <<'PY'
from pathlib import Path
import base64, sys
Path(sys.argv[1]).write_bytes(base64.b64decode(sys.argv[2]))
PY
    STORE_TYPE="$(detect_store_type "$STORE_PATH")"
    if keystore_unlocks "$STORE_PATH" "$ANDROID_KEY_PASSWORD" "$ANDROID_KEY_ALIAS" "$STORE_TYPE"; then
      write_keystore_properties "$STORE_PATH" "$ANDROID_KEY_PASSWORD" "$ANDROID_KEY_ALIAS" "$STORE_TYPE"
      echo "using ANDROID_KEY_* secrets ($STORE_TYPE)"
      used_private=1
    else
      echo "::warning::ANDROID_KEY_* secrets did not unlock the keystore (wrong password, alias, or bytes). Falling back to sideload.p12." >&2
      rm -f "$STORE_PATH"
    fi
  fi
  if [[ "$used_private" -eq 0 ]]; then
    if [[ -f "$SIDELOAD_STORE" ]]; then
      write_keystore_properties "$SIDELOAD_STORE" "dataexplorer-sideload" "sideload" "pkcs12"
      echo "using committed sideload keystore"
    else
      echo "warning: no keystore.properties and no sideload.p12 — release APK may be unsigned" >&2
    fi
  fi
fi

if grep -qF "$MARKER" "$GRADLE"; then
  echo "Android signing already patched in build.gradle.kts"
  exit 0
fi

python3 - "$GRADLE" "$MARKER" <<'PY'
from pathlib import Path
import sys

gradle = Path(sys.argv[1])
marker = sys.argv[2]
text = gradle.read_text()

if marker in text:
    print("already patched")
    raise SystemExit(0)

# Ensure imports used by the signing block.
if "import java.util.Properties" not in text:
    text = "import java.util.Properties\n" + text
if "import java.io.FileInputStream" not in text:
    # Place after the first import block line for readability.
    lines = text.splitlines(keepends=True)
    insert_at = 0
    for i, line in enumerate(lines):
        if line.startswith("import "):
            insert_at = i + 1
    lines.insert(insert_at, "import java.io.FileInputStream\n")
    text = "".join(lines)

signing_block = f"""
{marker}
signingConfigs {{
    create("release") {{
        val keystorePropertiesFile = rootProject.file("keystore.properties")
        if (keystorePropertiesFile.exists()) {{
            val keystoreProperties = Properties()
            keystoreProperties.load(FileInputStream(keystorePropertiesFile))
            keyAlias = keystoreProperties["keyAlias"] as String
            keyPassword = keystoreProperties["password"] as String
            storeFile = file(keystoreProperties["storeFile"] as String)
            storePassword = keystoreProperties["password"] as String
            storeType = (keystoreProperties["storeType"] as String?) ?: "pkcs12"
        }} else {{
            // Last-resort local installs when prepare did not write keystore.properties.
            initWith(getByName("debug"))
        }}
    }}
}}
"""

needle = "    buildTypes {"
if needle not in text:
    raise SystemExit(f"error: could not find buildTypes block in {gradle}")

text = text.replace(needle, signing_block + "\n" + needle, 1)

release_needle = '        getByName("release") {'
if release_needle not in text:
    raise SystemExit(f"error: could not find release buildType in {gradle}")

# Inject signingConfig as the first line inside the release block (once).
replacement = (
    '        getByName("release") {\n'
    '            signingConfig = signingConfigs.getByName("release")'
)
# Avoid double-inject if somehow partial.
if "signingConfig = signingConfigs.getByName(\"release\")" not in text:
    text = text.replace(release_needle, replacement, 1)

gradle.write_text(text)
print(f"patched release signing into {gradle}")
PY
