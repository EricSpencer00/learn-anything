#!/bin/zsh
set -eu
cd "${0:A:h}"
if node -e 'process.exit(Number(process.versions.node.split(".")[0]) < 24)' >/dev/null 2>&1; then
  runtime=$(command -v node)
elif [[ -x "$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node" ]]; then
  runtime="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node"
else
  echo 'Install Node 24.12 or newer and open this launcher again.'
  read -r '?Press Return to close.'
  exit 1
fi
"$runtime" --env-file-if-exists=.env server.mjs &
studio_pid=$!
trap 'kill "$studio_pid" 2>/dev/null || true' EXIT INT TERM
for attempt in {1..40}; do
  if ! kill -0 "$studio_pid" 2>/dev/null; then wait "$studio_pid"; exit 1; fi
  if curl --fail --silent "http://127.0.0.1:${PORT:-8787}/api/me" >/dev/null; then
    open "http://127.0.0.1:${PORT:-8787}"
    break
  fi
  sleep 0.2
done
wait "$studio_pid"
