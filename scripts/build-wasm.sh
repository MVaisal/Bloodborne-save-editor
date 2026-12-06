#!/usr/bin/env bash
# Build the Bloodborne save editor WebAssembly core (crates/bb-wasm)
# into src/wasm-pkg/ for the web frontend.
#
# Requirements: rustup + wasm-pack (https://rustwasm.github.io/wasm-pack/).
# The generated pkg is committed on the web-wasm-core branch so the
# integration phase does not need a Rust toolchain.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

rustup target add wasm32-unknown-unknown

wasm-pack build "$ROOT/crates/bb-wasm" \
    --target web \
    --out-dir "$ROOT/src/wasm-pkg" \
    --out-name bb_wasm

# wasm-pack drops a `.gitignore` containing `*` into the pkg; remove it
# so the generated package can be committed.
rm -f "$ROOT/src/wasm-pkg/.gitignore"

echo "Built src/wasm-pkg/:"
ls -lh "$ROOT/src/wasm-pkg/"
echo "WASM size (bytes): $(stat -c%s "$ROOT/src/wasm-pkg/bb_wasm_bg.wasm")"
