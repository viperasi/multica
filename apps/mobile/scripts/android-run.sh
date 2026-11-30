#!/usr/bin/env bash
# Build and run the Android app, re-applying app.config.ts to android/ first.
#
# `expo run:android` only prebuilds when android/ is missing (the same
# ensureNativeProjectAsync early-return as run:ios): once the directory
# exists it returns early and config plugins are never re-applied, so the
# application id, adaptive icon, and display name stay frozen at whatever
# the first prebuild produced while the build still reports success.
#
# android/ is gitignored and fully generated, so prebuilding on every run
# is safe and idempotent. --no-install skips the JS dependency install the
# caller has already done.
#
# APP_ENV and the .env file are supplied by the calling package.json script,
# so prebuild and run resolve the same variant. Arguments are forwarded to
# run:android only — prebuild takes the same flags for every variant.
set -euo pipefail

pnpm exec expo prebuild -p android --no-install
exec pnpm exec expo run:android "$@"
