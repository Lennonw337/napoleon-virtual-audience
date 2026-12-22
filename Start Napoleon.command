#!/bin/zsh
set -eu
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null || ! command -v npm >/dev/null || ! node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 20 ? 0 : 1)'; then
  echo "Install Node.js 20 or newer from nodejs.org, then open this file again."
  exit 1
fi
if ! node -e 'require("react"); require("react-dom"); require("./server/src/app")' >/dev/null 2>&1; then
  npm ci --no-audit --no-fund
fi
npm test
exec node launch.cjs
