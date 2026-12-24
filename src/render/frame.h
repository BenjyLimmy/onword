// The size of a frame in I420. Every frame has the same width; how many rows it has is given with each call.
#include <stdint.h>
#include <wasm_simd128.h>

#define WIDTH 1920
#define CHROMA_WIDTH (WIDTH / 2)

typedef v128_t vec;

// Whole macroblocks: 1080 rows are coded as 1088, and the SPS crops the 8 extra ones.
static inline int coded_rows(int rows) {
  return (rows + 15) & ~15;
}

static inline int luma_size(int rows) {
  return WIDTH * coded_rows(rows);
}

static inline int chroma_size(int rows) {
  return luma_size(rows) / 4;
}
