#!/bin/sh
set -e
cd "$(dirname "$0")"
cargo build --release --locked --lib --target wasm32-unknown-unknown
cp target/wasm32-unknown-unknown/release/scrambler.wasm ../src/lib/scrambler/scrambler.wasm
chmod 644 ../src/lib/scrambler/scrambler.wasm
