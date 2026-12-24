#!/bin/sh
# Builds src/render/yuv.wasm. It needs a clang that can link wasm, which that of Apple cannot:
# CLANG=$(brew --prefix emscripten)/libexec/llvm/bin/clang scripts/yuv.sh
set -eu

cd "$(dirname "$0")/../src/render"

"${CLANG:-clang}" yuv.c h264.c -o yuv.wasm \
  --target=wasm32 -O3 -msimd128 \
  -nostdlib -ffreestanding -fno-builtin \
  -Wl,--no-entry -Wl,--export-memory -Wl,--export=__heap_base \
  -Wl,--initial-memory=33554432 -Wl,-z,stack-size=65536
