#!/usr/bin/env bash
# Install the system packages and fonts Playwright's Chromium needs, without depending on a fast apt mirror.
#
# 1. Cache hit: install the saved .deb files (no network), then ask Playwright whether anything is missing.
# 2. Cache miss, damaged cache, failed install or anything missing: Playwright's own `install-deps` over the network,
#    90 s, twice. When that works on a cache miss, its .deb files are put in $DEB_CACHE for actions/cache to save.
# 3. Always: Chromium must start, or the job fails here.
# So the cache can only save time. It can never lead to fewer packages than step 2 installs.
#
# Env: DEB_CACHE, the folder actions/cache restores and saves. Run from the repo root, after `npm ci`.
# Unit tests (stubbed commands): tools/setup-browser.test.mjs
set -uo pipefail

: "${DEB_CACHE:?set DEB_CACHE to the folder of the cached .deb files}"
readonly PLAYWRIGHT=node_modules/.bin/playwright
readonly APT_ARCHIVES="${APT_ARCHIVES:-/var/cache/apt/archives}"
readonly NO_SOURCES=(-o Dir::Etc::SourceList=/dev/null -o Dir::Etc::SourceParts=/dev/null)

# `timeout` runs as root so that it may stop apt; PATH is passed on so that root finds node.
as_root_for() { sudo env "PATH=$PATH" DEBIAN_FRONTEND=noninteractive timeout -k 10 "$@"; }

# Install from the cache. apt checks dependencies before it changes anything, so a refusal leaves the system clean.
# With no package sources apt can only use the saved files. Without that it re-downloads the ones the mirror also has,
# and `--no-download` makes it refuse local files as well (both tried on Ubuntu 26.04).
install_from_cache() {
  [ -f "$DEB_CACHE/SHA256SUMS" ] || { echo "no cached packages"; return 1; }
  (cd "$DEB_CACHE" && sha256sum --check --strict --quiet SHA256SUMS) || { echo "cached packages are damaged"; return 1; }
  cache_was_used=yes
  as_root_for 60 apt-get "${NO_SOURCES[@]}" install -y --no-install-recommends "$DEB_CACHE"/*.deb || return 1
  # Playwright's own check: simulates its install and fails when any package it wants is missing.
  timeout -k 10 60 "$PLAYWRIGHT" install-deps --dry-run chromium
}

# Today's packages from the network, with a time limit so that a slow mirror cannot hold the job for long.
install_from_network() {
  # Allow-Downgrades: a rejected cache may have left versions that the mirror does not (yet) have.
  printf 'Acquire::Retries "3";\nAcquire::http::Timeout "15";\nAPT::Get::Allow-Downgrades "true";\n' | sudo tee /etc/apt/apt.conf.d/99ci-timeouts >/dev/null
  sudo apt-get clean # what is in the folder afterwards is exactly what this install downloaded
  for attempt in 1 2; do
    if as_root_for 90 "$PLAYWRIGHT" install-deps chromium; then return 0; fi
    echo "attempt $attempt did not finish"
    sudo dpkg --configure -a || true # repair a half-done install before the next try
  done
  return 1
}

# Keep the downloaded files for the next job. Any problem here only means that nothing is cached.
save_to_cache() {
  rm -rf "$DEB_CACHE"
  mkdir -p "$DEB_CACHE"
  if cp "$APT_ARCHIVES"/*.deb "$DEB_CACHE"/ && (cd "$DEB_CACHE" && sha256sum -- *.deb >SHA256SUMS); then
    echo "saved $(find "$DEB_CACHE" -name '*.deb' | wc -l) packages for the cache"
  else
    rm -rf "$DEB_CACHE"
    echo "::warning::the system packages could not be saved for the cache; the next job downloads them again"
  fi
}

cache_was_used=no
if install_from_cache; then
  echo "system packages: installed from the cache"
elif install_from_network; then
  echo "system packages: installed from the network"
  # After a cache that was only partly right, apt downloaded only the rest: not a complete set, so not worth saving.
  [ "$cache_was_used" = yes ] || save_to_cache
else
  echo "::warning::apt did not finish. If Chromium starts the job goes on, but fonts may be missing: if a layout test fails here, re-run the job."
fi

if ! node -e 'import("@playwright/test").then(async ({ chromium }) => (await chromium.launch()).close())'; then
  echo "::error::Chromium does not start on this runner"
  exit 1
fi
