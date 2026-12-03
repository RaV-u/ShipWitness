#!/usr/bin/env bash
set -euo pipefail
dest="${1:?destination required}"
mkdir -p "$dest"
archive="$dest/mcp-publisher_linux_amd64.tar.gz"
curl --fail --silent --show-error --location \
  https://github.com/modelcontextprotocol/registry/releases/download/v1.8.21/mcp-publisher_linux_amd64.tar.gz \
  --output "$archive"
printf '%s  %s\n' ca2e5b24e8fc2718be4bb58ab086b39b7d60c79840c24b2057bc3f36d6ab2a59 "$archive" | sha256sum -c -
tar -xzf "$archive" -C "$dest" mcp-publisher
