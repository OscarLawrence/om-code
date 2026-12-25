#!/usr/bin/env bash
set -eu

directory=$(cd -- "$(dirname -- "$0")" && pwd)
exec bash "$directory/../lib/with-om.sh" codex "$@"
