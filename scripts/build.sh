#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
rm -rf dist
mkdir dist
cp game/index.html game/app.webmanifest game/*.css game/*.mjs game/*.png game/*.woff dist/
