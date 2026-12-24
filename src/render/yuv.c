// BGRX, as a canvas gives it, to I420: BT.709, limited range, chroma sited left as in H.264.
#include "frame.h"

#define WEIGHTS(b, g, r) wasm_i16x8_const(b, g, r, 0, b, g, r, 0)
#define LOW(pixels) wasm_u16x8_extend_low_u8x16(pixels)
#define HIGH(pixels) wasm_u16x8_extend_high_u8x16(pixels)

static inline vec add_pairs(vec a, vec b) {
  return wasm_i32x4_add(wasm_i32x4_shuffle(a, b, 0, 2, 4, 6), wasm_i32x4_shuffle(a, b, 1, 3, 5, 7));
}

static inline vec luma_of_4(vec pixels) {
  const vec weights = WEIGHTS(2032, 20127, 5983);
  const vec offset = wasm_i32x4_const_splat((16 << 15) + (1 << 14));
  const vec low = wasm_i32x4_dot_i16x8(LOW(pixels), weights);
  const vec high = wasm_i32x4_dot_i16x8(HIGH(pixels), weights);
  return wasm_i32x4_shr(wasm_i32x4_add(add_pairs(low, high), offset), 15);
}

static inline vec luma_of_16(const vec *pixels) {
  return wasm_u8x16_narrow_i16x8(
      wasm_i16x8_narrow_i32x4(luma_of_4(pixels[0]), luma_of_4(pixels[1])),
      wasm_i16x8_narrow_i32x4(luma_of_4(pixels[2]), luma_of_4(pixels[3])));
}

static inline vec chroma_of_4(vec a, vec b, vec weights) {
  const vec offset = wasm_i32x4_const_splat((128 << 18) + (1 << 17));
  const vec sums = add_pairs(wasm_i32x4_dot_i16x8(a, weights), wasm_i32x4_dot_i16x8(b, weights));
  return wasm_i32x4_shr(wasm_i32x4_add(sums, offset), 18);
}

static inline vec chroma_of_8(const vec *sums, vec weights) {
  const vec left = chroma_of_4(sums[0], sums[1], weights);
  const vec right = chroma_of_4(sums[2], sums[3], weights);
  const vec narrow = wasm_i16x8_narrow_i32x4(left, right);
  return wasm_u8x16_narrow_i16x8(narrow, narrow);
}

// `columns`: two pixels a vector, each the sum of two rows; `before`: the two to their left.
// Each second pixel becomes [1 2 1] of itself and its neighbours.
static inline void smooth(const vec *columns, vec before, vec *out) {
  for (int n = 0; n < 4; n++) {
    vec smoothed[2];
    for (int half = 0; half < 2; half++) {
      const vec previous = n || half ? columns[2 * n + half - 1] : before;
      const vec current = columns[2 * n + half];
      const vec shifted = wasm_i64x2_shuffle(previous, current, 1, 2);
      const vec swapped = wasm_i64x2_shuffle(current, current, 1, 0);
      const vec pairs = wasm_i16x8_add(shifted, wasm_i64x2_shuffle(current, swapped, 0, 2));
      smoothed[half] = wasm_i16x8_add(pairs, wasm_i64x2_shuffle(pairs, pairs, 1, 0));
    }
    out[n] = wasm_i64x2_shuffle(smoothed[0], smoothed[1], 0, 2);
  }
}

static inline uint32_t pixel_at(const uint8_t *at) {
  return *(const uint32_t *)at;
}

static inline int is_flat(
    const vec *top, const vec *bottom, const uint8_t *above, const uint8_t *below) {
  const vec colour = wasm_v128_load32_splat(above);
  #define DIFFERS(n) \
    wasm_v128_or(wasm_v128_xor(top[n], colour), wasm_v128_xor(bottom[n], colour))
  const vec differs = wasm_v128_or(
      wasm_v128_or(DIFFERS(0), DIFFERS(1)), wasm_v128_or(DIFFERS(2), DIFFERS(3)));
  return !wasm_v128_any_true(differs) && pixel_at(below) == pixel_at(above);
}

// Returns how many blocks of 16 x 2 pixels took the short path: one flat colour, the pixels to
// their left included, and the same as the last such block.
__attribute__((export_name("conv"))) int conv(
    const uint8_t *pixels, uint8_t *y, int rows) {
  const vec to_u = WEIGHTS(14392, -11094, -3298);
  const vec to_v = WEIGHTS(-1320, -13072, 14392);
  uint8_t *u = y + luma_size(rows);
  uint8_t *v = u + chroma_size(rows);
  uint32_t last_colour = 0;
  int has_last = 0;
  int repeated = 0;
  vec last_y = wasm_i32x4_const_splat(0);
  vec last_u = last_y;
  vec last_v = last_y;
  for (int row = 0; row < rows; row += 2) {
    for (int x = 0; x < WIDTH; x += 16) {
      const uint8_t *above = pixels + 4 * x;
      const uint8_t *below = above + WIDTH * 4;
      const int left = x ? 4 : 0;
      vec top[4];
      vec bottom[4];
      for (int n = 0; n < 4; n++) {
        top[n] = wasm_v128_load(above + 16 * n);
        bottom[n] = wasm_v128_load(below + 16 * n);
      }
      const int flat = is_flat(top, bottom, above - left, below - left);
      const uint32_t colour = pixel_at(above - left);
      if (flat && has_last && colour == last_colour) {
        repeated++;
        wasm_v128_store(y + x, last_y);
        wasm_v128_store(y + WIDTH + x, last_y);
        wasm_v128_store64_lane(u + x / 2, last_u, 0);
        wasm_v128_store64_lane(v + x / 2, last_v, 0);
        continue;
      }
      const vec luma = luma_of_16(top);
      const vec luma_below = luma_of_16(bottom);
      wasm_v128_store(y + x, luma);
      wasm_v128_store(y + WIDTH + x, luma_below);

      const int two_left = x ? 8 : 0;
      vec before = wasm_i16x8_add(
          wasm_u16x8_load8x8(above - two_left), wasm_u16x8_load8x8(below - two_left));
      if (!x) before = wasm_i64x2_shuffle(before, before, 0, 0);
      vec columns[8];
      for (int n = 0; n < 4; n++) {
        columns[2 * n] = wasm_i16x8_add(LOW(top[n]), LOW(bottom[n]));
        columns[2 * n + 1] = wasm_i16x8_add(HIGH(top[n]), HIGH(bottom[n]));
      }
      vec sums[4];
      smooth(columns, before, sums);
      const vec new_u = chroma_of_8(sums, to_u);
      const vec new_v = chroma_of_8(sums, to_v);
      wasm_v128_store64_lane(u + x / 2, new_u, 0);
      wasm_v128_store64_lane(v + x / 2, new_v, 0);
      if (flat) {
        has_last = 1;
        last_colour = colour;
        last_y = luma;
        last_u = new_u;
        last_v = new_v;
      }
    }
    pixels += WIDTH * 8;
    y += WIDTH * 2;
    u += CHROMA_WIDTH;
    v += CHROMA_WIDTH;
  }
  return repeated;
}
