#!/usr/bin/env bash
# Generate Android keystores / encode iOS signing material and print GitHub
# Actions secret values. See signing/README.md.
#
# Usage (from apps/mobile):
#   bash scripts/generate-mobile-signing.sh --help
#   bash scripts/generate-mobile-signing.sh secrets-list
#   bash scripts/generate-mobile-signing.sh android [--password '…'] [--gh]
#   bash scripts/generate-mobile-signing.sh android --sideload [--force]
#   bash scripts/generate-mobile-signing.sh ios checklist
#   bash scripts/generate-mobile-signing.sh ios encode --cert FILE --profile FILE --password '…' [--gh]
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SIGNING="$ROOT/signing"
PRIVATE_DIR="$SIGNING/private"
SIDELOAD_STORE="$SIGNING/sideload.p12"
BUNDLE_ID="com.fourd.dataexplorer.mobile"
STAMP="$(date +%Y%m%d)"

SIDELOAD_ALIAS="sideload"
SIDELOAD_PASSWORD="dataexplorer-sideload"
SIDELOAD_DN="/CN=Data Explorer Sideload/OU=Mobile/O=4D Data Explorer/L=Open Source/C=US"

UPLOAD_ALIAS="upload"
UPLOAD_DN="/CN=Data Explorer Upload/OU=Mobile/O=4D Data Explorer/L=Open Source/C=US"

# ~27 years — Play requires a long-lived upload cert.
CERT_DAYS=10000

usage() {
  cat <<'EOF'
Generate mobile signing material for Data Explorer.

Usage:
  generate-mobile-signing.sh --help
  generate-mobile-signing.sh secrets-list
  generate-mobile-signing.sh android [--password PASS] [--gh] [--force]
  generate-mobile-signing.sh android --sideload [--force]
  generate-mobile-signing.sh ios checklist
  generate-mobile-signing.sh ios encode --cert FILE --profile FILE --password PASS [--gh]

Android
  Default: private Play/upload PKCS12 under signing/private/ (gitignored).
  --sideload   Rotate the committed public GitHub-Release keystore.
  --password   Keystore password (prompt / random if omitted; ignored for --sideload).
  --force      Overwrite an existing file for this date / sideload.p12.
  --gh         Push ANDROID_KEY_* secrets with the GitHub CLI.

iOS
  Apple does not let you invent certs offline. Create them in the Developer
  portal, then encode for CI.

PKCS12 files use SHA1+3DES so Android Gradle Plugin can unlock them (Java 21
keytool AES PKCS12 often fails with "keystore password was incorrect").
EOF
}

die() {
  echo "error: $*" >&2
  exit 1
}

need_cmd() {
  command -v "$1" >/dev/null 2>&1 || die "missing command: $1"
}

b64_file() {
  python3 - "$1" <<'PY'
from pathlib import Path
import base64, sys
print(base64.b64encode(Path(sys.argv[1]).read_bytes()).decode("ascii"))
PY
}

random_password() {
  python3 - <<'PY'
import secrets, string
alphabet = string.ascii_letters + string.digits
print("".join(secrets.choice(alphabet) for _ in range(32)))
PY
}

read_password() {
  local prompt="$1"
  local pass=""
  if [[ -t 0 ]]; then
    read -r -s -p "$prompt" pass
    echo >&2
  fi
  if [[ -z "$pass" ]]; then
    pass="$(random_password)"
    echo "generated password (also written to the report / .env file)" >&2
  fi
  printf '%s' "$pass"
}

export_pkcs12() {
  local out="$1" alias="$2" password="$3" dn="$4"
  need_cmd openssl
  mkdir -p "$(dirname "$out")"
  local tmp err
  tmp="$(mktemp -d "${TMPDIR:-/tmp}/de-signing.XXXXXX")"
  err="$tmp/req.err"
  if ! openssl req -newkey rsa:2048 -nodes \
    -keyout "$tmp/key.pem" \
    -x509 -days "$CERT_DAYS" \
    -subj "$dn" \
    -out "$tmp/cert.pem" 2>"$err"; then
    cat "$err" >&2
    rm -rf "$tmp"
    die "openssl req failed"
  fi
  # Match committed sideload.p12 (PBE-SHA1-3DES). AGP + Java 21 still open this;
  # modern keytool AES PKCS12 often reports "password was incorrect".
  # env: avoids `pass:` breaking on passwords that contain `:`.
  if ! DE_P12_PASS="$password" openssl pkcs12 -export \
    -inkey "$tmp/key.pem" \
    -in "$tmp/cert.pem" \
    -name "$alias" \
    -out "$out" \
    -passout env:DE_P12_PASS \
    -keypbe PBE-SHA1-3DES \
    -certpbe PBE-SHA1-3DES \
    -macalg sha1 >/dev/null; then
    rm -rf "$tmp"
    die "openssl pkcs12 export failed"
  fi
  rm -rf "$tmp"
  chmod 600 "$out"
}

gh_set_secret() {
  local name="$1" value="$2"
  need_cmd gh
  printf '%s' "$value" | gh secret set "$name"
  echo "set GitHub secret $name"
}

cmd_secrets_list() {
  cat <<EOF
GitHub Actions secrets used by apps/mobile (repo: current gh default).

| Secret | Platform | Required for |
| --- | --- | --- |
| ANDROID_KEY_BASE64 | Android | Private / Play upload signing |
| ANDROID_KEY_ALIAS | Android | Private / Play upload signing |
| ANDROID_KEY_PASSWORD | Android | Private / Play upload signing |
| IOS_CERTIFICATE | iOS | Manual device / IPA signing |
| IOS_CERTIFICATE_PASSWORD | iOS | Manual device / IPA signing |
| IOS_MOBILE_PROVISION | iOS | Manual device / IPA signing |
| APPLE_API_ISSUER / APPLE_API_KEY / APPLE_API_KEY_PATH | iOS | Automatic Xcode signing in CI |

Unset ANDROID_KEY_* to sign GitHub Release APKs with signing/sideload.p12
(alias=${SIDELOAD_ALIAS}, password=${SIDELOAD_PASSWORD}).

Never commit files under signing/private/.
EOF
}

cmd_android_sideload() {
  local force="$1"
  if [[ -f "$SIDELOAD_STORE" && "$force" != "1" ]]; then
    die "$SIDELOAD_STORE already exists. Re-run with --force (breaks in-place upgrades of sideload installs)."
  fi
  export_pkcs12 "$SIDELOAD_STORE" "$SIDELOAD_ALIAS" "$SIDELOAD_PASSWORD" "$SIDELOAD_DN"
  echo "wrote $SIDELOAD_STORE"
  echo "  alias:    $SIDELOAD_ALIAS"
  echo "  password: $SIDELOAD_PASSWORD"
  echo "This key is public. Do not upload APKs signed with it to Play Console."
  echo "Commit: git add signing/sideload.p12"
}

cmd_android_upload() {
  local password="$1" force="$2" push_gh="$3"
  mkdir -p "$PRIVATE_DIR"
  local store="$PRIVATE_DIR/upload-${STAMP}.p12"
  local envf="$PRIVATE_DIR/upload-${STAMP}.env"
  local report="$PRIVATE_DIR/github-secrets-android-${STAMP}.md"
  if [[ -f "$store" && "$force" != "1" ]]; then
    die "$store already exists. Re-run with --force to overwrite today's keystore."
  fi
  if [[ -z "$password" ]]; then
    password="$(read_password "Keystore password (empty = generate): ")"
  fi
  export_pkcs12 "$store" "$UPLOAD_ALIAS" "$password" "$UPLOAD_DN"
  local b64
  b64="$(b64_file "$store")"
  umask 077
  cat >"$envf" <<EOF
ANDROID_KEY_ALIAS=${UPLOAD_ALIAS}
ANDROID_KEY_PASSWORD=${password}
ANDROID_KEY_STORE=${store}
EOF
  cat >"$report" <<EOF
# Android GitHub secrets (${STAMP})

Bundle id: \`${BUNDLE_ID}\`

Store (gitignored): \`${store}\`

Paste these into **Settings → Secrets and variables → Actions**, or run with \`--gh\`.

| Secret | Value |
| --- | --- |
| \`ANDROID_KEY_ALIAS\` | \`${UPLOAD_ALIAS}\` |
| \`ANDROID_KEY_PASSWORD\` | \`${password}\` |
| \`ANDROID_KEY_BASE64\` | (see below) |

\`\`\`
gh secret set ANDROID_KEY_ALIAS --body '${UPLOAD_ALIAS}'
gh secret set ANDROID_KEY_PASSWORD --body '${password}'
gh secret set ANDROID_KEY_BASE64 < ${store}.b64
\`\`\`

### ANDROID_KEY_BASE64

\`\`\`
${b64}
\`\`\`

Local release build:

\`\`\`bash
export ANDROID_KEY_BASE64='${b64}'
export ANDROID_KEY_ALIAS=${UPLOAD_ALIAS}
export ANDROID_KEY_PASSWORD='${password}'
cd apps/mobile && bun run tauri:android:build
\`\`\`
EOF
  echo "wrote $store"
  echo "wrote $envf"
  echo "wrote $report"
  echo
  echo "ANDROID_KEY_ALIAS=${UPLOAD_ALIAS}"
  echo "ANDROID_KEY_PASSWORD=${password}"
  echo "ANDROID_KEY_BASE64=${b64}"
  echo
  echo "Keep signing/private/ out of git."
  if [[ "$push_gh" == "1" ]]; then
    gh_set_secret ANDROID_KEY_ALIAS "$UPLOAD_ALIAS"
    gh_set_secret ANDROID_KEY_PASSWORD "$password"
    gh_set_secret ANDROID_KEY_BASE64 "$b64"
  else
    echo "Push to GitHub: re-run with --gh, or paste from $report"
  fi
}

cmd_ios_checklist() {
  cat <<EOF
iOS signing checklist (paid Apple Developer program)

Bundle id must be ${BUNDLE_ID}.

1. Certificates, Identifiers & Profiles → Identifiers
   Create/confirm App ID ${BUNDLE_ID}.
2. Certificates
   - TestFlight / App Store / Ad Hoc → Apple Distribution
   - Cable install → Apple Development
   Export the certificate from Keychain as a .p12 (choose a password).
3. Profiles
   Create a matching provisioning profile and download the .mobileprovision.
4. Encode for CI:

   bash scripts/generate-mobile-signing.sh ios encode \\
     --cert ~/Downloads/Distribution.p12 \\
     --profile ~/Downloads/DataExplorer.mobileprovision \\
     --password 'p12-export-password' \\
     [--gh]

Secrets: IOS_CERTIFICATE, IOS_CERTIFICATE_PASSWORD, IOS_MOBILE_PROVISION.

Automatic signing instead: APPLE_API_ISSUER, APPLE_API_KEY, APPLE_API_KEY_PATH.
See https://v2.tauri.app/distribute/sign/ios/
EOF
}

cmd_ios_encode() {
  local cert="" profile="" password="" push_gh="$1"
  shift
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --cert) cert="${2:-}"; shift 2 ;;
      --profile) profile="${2:-}"; shift 2 ;;
      --password) password="${2:-}"; shift 2 ;;
      --gh) push_gh=1; shift ;;
      *) die "unknown argument: $1" ;;
    esac
  done
  [[ -n "$cert" && -f "$cert" ]] || die "--cert FILE is required"
  [[ -n "$profile" && -f "$profile" ]] || die "--profile FILE is required"
  [[ -n "$password" ]] || die "--password is required (the .p12 export password)"
  mkdir -p "$PRIVATE_DIR"
  local cert_b64 profile_b64
  cert_b64="$(b64_file "$cert")"
  profile_b64="$(b64_file "$profile")"
  local report="$PRIVATE_DIR/github-secrets-ios-${STAMP}.md"
  umask 077
  cat >"$report" <<EOF
# iOS GitHub secrets (${STAMP})

Bundle id: \`${BUNDLE_ID}\`

| Secret | Source |
| --- | --- |
| \`IOS_CERTIFICATE\` | base64 of $(basename "$cert") |
| \`IOS_CERTIFICATE_PASSWORD\` | \`${password}\` |
| \`IOS_MOBILE_PROVISION\` | base64 of $(basename "$profile") |

### IOS_CERTIFICATE

\`\`\`
${cert_b64}
\`\`\`

### IOS_MOBILE_PROVISION

\`\`\`
${profile_b64}
\`\`\`
EOF
  echo "wrote $report"
  echo "IOS_CERTIFICATE_PASSWORD=${password}"
  echo "IOS_CERTIFICATE=<base64 in report>"
  echo "IOS_MOBILE_PROVISION=<base64 in report>"
  if [[ "$push_gh" == "1" ]]; then
    gh_set_secret IOS_CERTIFICATE "$cert_b64"
    gh_set_secret IOS_CERTIFICATE_PASSWORD "$password"
    gh_set_secret IOS_MOBILE_PROVISION "$profile_b64"
  else
    echo "Push to GitHub: re-run with --gh, or paste from $report"
  fi
}

# --- argv ---
FORCE=0
PUSH_GH=0
SIDELOAD=0
PASSWORD=""
COMMAND="${1:-}"
[[ $# -gt 0 ]] && shift || true

case "$COMMAND" in
  ""|-h|--help|help) usage; exit 0 ;;
  secrets-list) cmd_secrets_list; exit 0 ;;
  android)
    while [[ $# -gt 0 ]]; do
      case "$1" in
        --sideload) SIDELOAD=1; shift ;;
        --force|-f) FORCE=1; shift ;;
        --gh) PUSH_GH=1; shift ;;
        --password)
          PASSWORD="${2:-}"
          [[ -n "$PASSWORD" ]] || die "--password requires a value"
          shift 2
          ;;
        *) die "unknown argument: $1" ;;
      esac
    done
    if [[ "$SIDELOAD" == "1" ]]; then
      cmd_android_sideload "$FORCE"
    else
      cmd_android_upload "$PASSWORD" "$FORCE" "$PUSH_GH"
    fi
    ;;
  ios)
    SUB="${1:-}"
    shift || true
    case "$SUB" in
      checklist) cmd_ios_checklist ;;
      encode) cmd_ios_encode "$PUSH_GH" "$@" ;;
      *) die "usage: generate-mobile-signing.sh ios checklist|encode ..." ;;
    esac
    ;;
  *) die "unknown command: $COMMAND (try --help)" ;;
esac
