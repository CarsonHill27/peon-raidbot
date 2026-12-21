#!/bin/bash
# Installs npm packages when a Claude Code cloud session starts, so `npm test` works right away.
set -euo pipefail

# Cloud sessions only. On a PC, run `npm install` yourself.
if [ "${CLAUDE_CODE_REMOTE:-}" != "true" ]; then
  exit 0
fi

cd "${CLAUDE_PROJECT_DIR:-.}"

# Reinstall only when one of these files changed since the last good install.
hashes=node_modules/.session-start.sha256
if ! sha256sum --check --status "$hashes" 2>/dev/null; then
  # Drop the old hashes first, so a failed install gets retried next time.
  rm -f "$hashes"
  npm install --no-audit --no-fund
  sha256sum .claude/hooks/session-start.sh package.json package-lock.json > "$hashes"
fi
