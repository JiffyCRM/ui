#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

RECORD_SOURCE="../record/api/proto/record/v1/record.proto"
MCP_SOURCE="../record/api/proto/mcp/v1/mcp.proto"
RECORD_TARGET="proto/record/v1/record.proto"
MCP_TARGET="proto/mcp/v1/mcp.proto"

if [[ ! -f "$RECORD_SOURCE" || ! -f "$MCP_SOURCE" ]]; then
  echo "record proto not found at ../record/api/proto" >&2
  echo "Clone record next to ui, or copy the proto manually." >&2
  exit 1
fi

mkdir -p "$(dirname "$RECORD_TARGET")" "$(dirname "$MCP_TARGET")"
cp "$RECORD_SOURCE" "$RECORD_TARGET"
cp "$MCP_SOURCE" "$MCP_TARGET"
echo "synced $RECORD_TARGET and $MCP_TARGET from record"
