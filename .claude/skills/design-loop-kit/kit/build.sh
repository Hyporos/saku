#!/usr/bin/env bash
# Kept for older notes: the build is build.js (or `dl build`).
exec node "$(cd "$(dirname "$0")" && pwd)/build.js" "$@"
