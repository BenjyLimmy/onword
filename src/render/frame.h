// The size of a frame in I420.
#include <stdint.h>
#include <wasm_simd128.h>

#define WIDTH 1920
#define HEIGHT 1080
#define CODED_HEIGHT 1088 // whole macroblocks: the SPS crops the 8 extra rows
#define LUMA_SIZE (WIDTH * CODED_HEIGHT)
#define CHROMA_SIZE (LUMA_SIZE / 4)
#define CHROMA_WIDTH (WIDTH / 2)

typedef v128_t vec;
