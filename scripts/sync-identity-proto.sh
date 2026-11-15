#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

SOURCE="../identity-link/api/proto/identity/v1/identity.proto"
TARGET="proto/identity/v1/identity.proto"

if [[ ! -f "$SOURCE" ]]; then
  echo "identity-link proto not found at $SOURCE" >&2
  echo "Clone identity-link next to ui, or copy the proto manually." >&2
  exit 1
fi

cp "$SOURCE" "$TARGET"
echo "synced $TARGET from identity-link"
