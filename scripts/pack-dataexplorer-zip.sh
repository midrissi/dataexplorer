#!/usr/bin/env bash
# Pack the Vite build as DataExplorer.zip with a top-level `dataexplorer/` folder
# for 4D WebFolder installs. Only the built assets are included (no git source).
#
# Usage:
#   scripts/pack-dataexplorer-zip.sh [DataBrowserDir] [OutputZip]
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SRC="${1:-$ROOT/apps/dataexplorer/DataBrowser}"
OUT="${2:-$ROOT/apps/dataexplorer/DataExplorer.zip}"

if [[ ! -f "$SRC/index.html" ]]; then
  echo "error: missing built index.html at $SRC (run bun --filter @4d/dataexplorer build first)" >&2
  exit 1
fi

STAGE="$(mktemp -d)"
cleanup() { rm -rf "$STAGE"; }
trap cleanup EXIT

mkdir -p "$STAGE/dataexplorer"
cp -R "$SRC"/. "$STAGE/dataexplorer/"
find "$STAGE/dataexplorer" -type f -name '*.map' -delete

rm -f "$OUT"
mkdir -p "$(dirname "$OUT")"
( cd "$STAGE" && zip -r "$OUT" dataexplorer )
echo "wrote $OUT"
