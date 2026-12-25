#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MODEL_NAME="vosk-model-small-hi-0.22"
MODEL_URL="https://alphacephei.com/vosk/models/${MODEL_NAME}.zip"
ASSET_DIR="${ROOT_DIR}/app/src/main/assets/${MODEL_NAME}"
TEMP_DIR="$(mktemp -d)"
trap 'rm -rf "${TEMP_DIR}"' EXIT

mkdir -p "${TEMP_DIR}/extracted"
curl --fail --location --silent --show-error --retry 3 --retry-all-errors --retry-delay 2 --connect-timeout 20 --max-time 240 --proto '=https' --tlsv1.2 \
  "${MODEL_URL}" --output "${TEMP_DIR}/${MODEL_NAME}.zip"
ARCHIVE_BYTES="$(wc -c < "${TEMP_DIR}/${MODEL_NAME}.zip" | tr -d ' ')"
test "${ARCHIVE_BYTES}" -ge 25000000
test "${ARCHIVE_BYTES}" -le 70000000
unzip -tq "${TEMP_DIR}/${MODEL_NAME}.zip"
unzip -q "${TEMP_DIR}/${MODEL_NAME}.zip" -d "${TEMP_DIR}/extracted"

SOURCE_DIR="${TEMP_DIR}/extracted/${MODEL_NAME}"
test -d "${SOURCE_DIR}"
test -f "${SOURCE_DIR}/conf/model.conf"
test -d "${SOURCE_DIR}/am"
test -d "${SOURCE_DIR}/graph"

rm -rf "${ASSET_DIR}"
mkdir -p "${ASSET_DIR}"
cp -a "${SOURCE_DIR}/." "${ASSET_DIR}/"
printf '%s\n' 'saad-ai-vosk-hi-0.22' > "${ASSET_DIR}/uuid"

MODEL_BYTES="$(du -sb "${ASSET_DIR}" | awk '{print $1}')"
test "${MODEL_BYTES}" -ge 35000000
echo "Prepared official Vosk Hindi offline model: ${MODEL_BYTES} bytes of model assets."
echo "Bundled model file extensions:"
find "${ASSET_DIR}" -type f -printf '%P\n' | awk -F. 'NF > 1 { count[tolower($NF)]++ } END { for (ext in count) printf "%s %d\n", ext, count[ext] }' | sort
echo "Model symlinks (should be empty):"
find "${ASSET_DIR}" -type l -printf '%P -> %l\n' | sort
