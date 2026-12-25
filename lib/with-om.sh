#!/usr/bin/env bash
set -eu

agent=$1
shift

if [[ ! -t 0 || ! -t 1 || -z ${TMUX_PANE:-} ]]; then
  echo 'om-code: run this launcher from an interactive tmux pane.' >&2
  exit 1
fi

for command in node tmux "$agent"; do
  if ! command -v "$command" >/dev/null; then
    echo "om-code: $command is required." >&2
    exit 1
  fi
done

directory=$(cd -- "$(dirname -- "$0")" && pwd)
export OM_CODE_TMUX_AGENT="$agent"
export OM_CODE_RUN_DIR
OM_CODE_RUN_DIR=$(mktemp -d "${TMPDIR:-/tmp}/om-code.XXXXXXXX")
trap 'rm -rf -- "$OM_CODE_RUN_DIR"; wait "$watcher" || true' EXIT
trap 'exit 143' TERM
trap 'exit 129' HUP

node "$directory/pane.mjs" watch "$TMUX_PANE" "$$" "$agent" </dev/null >/dev/null 2>&1 &
watcher=$!
"$agent" "$@"
