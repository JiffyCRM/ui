#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

SOURCE="../membership/api/proto/membership/v1/membership.proto"
TARGET="proto/membership/v1/membership.proto"

if [[ ! -f "$SOURCE" ]]; then
  echo "membership proto not found at $SOURCE" >&2
  echo "Clone membership next to ui, or copy the proto manually." >&2
  exit 1
fi

cp "$SOURCE" "$TARGET"
echo "synced $TARGET from membership"
