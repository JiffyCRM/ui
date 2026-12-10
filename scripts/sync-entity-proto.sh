#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

SOURCE="../entity/api/proto/entity/v1/entity.proto"
TARGET="proto/entity/v1/entity.proto"

if [[ ! -f "$SOURCE" ]]; then
  echo "entity proto not found at $SOURCE" >&2
  echo "Clone entity next to ui, or copy the proto manually." >&2
  exit 1
fi

mkdir -p "$(dirname "$TARGET")"
cp "$SOURCE" "$TARGET"
echo "synced $TARGET from entity"
