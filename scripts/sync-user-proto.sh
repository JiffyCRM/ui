#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

SOURCE="../user/api/proto/user/v1/user.proto"
TARGET="proto/user/v1/user.proto"

if [[ ! -f "$SOURCE" ]]; then
  echo "user proto not found at $SOURCE" >&2
  echo "Clone user next to ui, or copy the proto manually." >&2
  exit 1
fi

mkdir -p "$(dirname "$TARGET")"
cp "$SOURCE" "$TARGET"
echo "synced $TARGET from user"
