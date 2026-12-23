#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

SOURCE="../agent/api/proto/agent/v1/agent.proto"
TARGET="proto/agent/v1/agent.proto"

if [[ ! -f "$SOURCE" ]]; then
  echo "agent proto not found at $SOURCE" >&2
  echo "Clone agent next to ui, or copy the proto manually." >&2
  exit 1
fi

mkdir -p "$(dirname "$TARGET")"
cp "$SOURCE" "$TARGET"
echo "synced $TARGET from agent"