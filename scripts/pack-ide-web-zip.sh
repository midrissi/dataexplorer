#!/usr/bin/env bash
# Pack the IDE Vite build as a ZIP with a top-level `4d-code/` folder.
# Only built assets are included (no git source).
#
# Usage:
#   scripts/pack-ide-web-zip.sh [DistDir] [OutputZip]
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SRC="${1:-$ROOT/apps/ide/dist}"
OUT="${2:-$ROOT/apps/ide/4D-Code.zip}"

# Resolve relative paths against the caller's cwd (before we cd into STAGE).
[[ "$SRC" = /* ]] || SRC="$(pwd)/$SRC"
[[ "$OUT" = /* ]] || OUT="$(pwd)/$OUT"

if [[ ! -f "$SRC/index.html" ]]; then
  echo "error: missing built index.html at $SRC (run bun --filter @4d/ide build first)" >&2
  exit 1
fi

STAGE="$(mktemp -d)"
cleanup() { rm -rf "$STAGE"; }
trap cleanup EXIT

mkdir -p "$STAGE/4d-code"
cp -R "$SRC"/. "$STAGE/4d-code/"
find "$STAGE/4d-code" -type f -name '*.map' -delete

rm -f "$OUT"
mkdir -p "$(dirname "$OUT")"
(cd "$STAGE" && zip -r "$OUT" 4d-code)
echo "wrote $OUT"
