// I420 to lossless H.264, for the way to ffmpeg: a macroblock that did not change is P_Skip, one
// that did is I_PCM, its raw bytes. CAVLC, no deblocking, one reference.
#include "frame.h"

static uint8_t *next;
static uint32_t pending; // bits that do not fill a byte yet
static int pending_count;
static int zeros; // bytes of 0 in a row: after two a small byte is escaped

static inline void byte(uint8_t b) {
  if (zeros >= 2 && b <= 3) {
    *next++ = 3;
    zeros = 0;
  }
  *next++ = b;
  zeros = b ? 0 : zeros + 1;
}

static inline void bits(uint32_t x, int n) {
  while (n--) {
    pending = pending << 1 | (x >> n & 1);
    if (++pending_count == 8) {
      byte(pending);
      pending = 0;
      pending_count = 0;
    }
  }
}

// A number in the code H.264 calls ue(v).
static inline void ue(uint32_t x) {
  x++;
  int n = 31 - __builtin_clz(x);
  bits(0, n);
  bits(x, n + 1);
}

static inline void align(void) {
  while (pending_count) bits(0, 1);
}

static inline void start_unit(uint8_t kind) {
  *next++ = 0;
  *next++ = 0;
  *next++ = 0;
  *next++ = 1;
  *next++ = kind;
  zeros = 0;
}

static inline void start_stream(uint8_t *out) {
  next = out;
  pending_count = 0;
  pending = 0;
}

static inline int same(const uint8_t *a, const uint8_t *b, int stride, int size) {
  vec differs = wasm_i32x4_const_splat(0);
  if (size == 16) {
    for (int i = 0; i < 16; i++) {
      const vec row = wasm_v128_load(a + i * stride);
      differs = wasm_v128_or(differs, wasm_v128_xor(row, wasm_v128_load(b + i * stride)));
    }
  } else {
    for (int i = 0; i < 8; i++) {
      const vec row = wasm_v128_load64_zero(a + i * stride);
      differs = wasm_v128_or(differs, wasm_v128_xor(row, wasm_v128_load64_zero(b + i * stride)));
    }
  }
  return !wasm_v128_any_true(differs);
}

static inline uint64_t *as_64(const uint8_t *at) {
  return (uint64_t *)at;
}

static inline void raw_chroma(const uint8_t *from) {
  for (int k = 0; k < 8; k++, next += 8) *as_64(next) = *as_64(from + k * CHROMA_WIDTH);
}

// One picture in I420 as one slice, `before` being the one before it. `n` is its number in the
// chunk: 0 is the IDR frame.
__attribute__((export_name("pack"))) int pack(
    const uint8_t *picture, const uint8_t *before, uint8_t *out, int n, int rows) {
  start_stream(out);
  start_unit(n ? 0x61 : 0x65);
  ue(0); // first macroblock
  ue(n ? 5 : 7); // slice type: P or I
  ue(0); // picture parameter set
  bits(n & 15, 4); // frame number
  if (!n) ue(0); // idr_pic_id
  if (n) bits(0, 3); // no override of the references, no reordering, no marking
  else bits(0, 2); // two flags of marking
  ue(0); // qp delta
  ue(1); // deblocking off

  uint32_t skipped = 0;
  const uint8_t *all_u = picture + luma_size(rows);
  const uint8_t *all_v = all_u + chroma_size(rows);
  const long back = before - picture;
  for (int row = 0; row < coded_rows(rows) / 16; row++) {
    for (int column = 0; column < WIDTH / 16; column++) {
      const uint8_t *y = picture + row * 16 * WIDTH + column * 16;
      const uint8_t *u = all_u + row * 8 * CHROMA_WIDTH + column * 8;
      const uint8_t *v = all_v + row * 8 * CHROMA_WIDTH + column * 8;
      if (n && same(y, y + back, WIDTH, 16) && same(u, u + back, CHROMA_WIDTH, 8) &&
          same(v, v + back, CHROMA_WIDTH, 8)) {
        skipped++;
        continue;
      }
      if (n) {
        ue(skipped);
        skipped = 0;
        ue(30); // I_PCM in a P slice
      } else {
        ue(25); // I_PCM in an I slice
      }
      align();
      // in limited range no byte is ever 0, so there is nothing to escape
      for (int k = 0; k < 16; k++, next += 16) wasm_v128_store(next, wasm_v128_load(y + k * WIDTH));
      raw_chroma(u);
      raw_chroma(v);
      zeros = 0;
    }
  }
  if (skipped) ue(skipped);
  bits(1, 1); // stop bit
  align();
  return next - out;
}

// The sequence and picture parameter sets.
__attribute__((export_name("head"))) int head(uint8_t *out, int rows) {
  start_stream(out);
  start_unit(0x67);
  bits(66, 8); // baseline
  bits(0, 8);
  bits(51, 8); // level 5.1
  ue(0);
  ue(0); // frame numbers of 4 bits
  ue(2); // pictures come in the order they are shown
  ue(1); // one reference
  bits(0, 1);
  ue(WIDTH / 16 - 1);
  ue(coded_rows(rows) / 16 - 1);
  bits(1, 1); // frames, no fields
  bits(1, 1);
  bits(1, 1); // cropped: left, right, top, bottom
  ue(0);
  ue(0);
  ue(0);
  ue((coded_rows(rows) - rows) / 2);
  bits(1, 1); // what follows describes the picture
  bits(1, 1);
  bits(1, 8); // square pixels
  bits(1, 1);
  bits(0, 1); // no overscan
  bits(1, 1);
  bits(5, 3);
  bits(0, 1); // limited range
  bits(1, 1);
  bits(1, 8); // BT.709: primaries, transfer, matrix
  bits(1, 8);
  bits(1, 8);
  bits(1, 1); // chroma sited left
  ue(0);
  ue(0);
  bits(0, 1); // no timing, no buffer model of two kinds, no structure
  bits(0, 1);
  bits(0, 1);
  bits(0, 1);
  bits(0, 1); // no restriction of the stream
  bits(1, 1); // stop bit
  align();
  start_unit(0x68);
  ue(0);
  ue(0);
  bits(0, 1); // CAVLC
  bits(0, 1);
  ue(0);
  ue(0); // references of the two lists
  ue(0);
  bits(0, 1); // no weighted prediction
  bits(0, 2);
  ue(0); // qp of luma, qp of switching, offset of chroma
  ue(0);
  ue(0);
  bits(1, 1); // a slice says how it is deblocked
  bits(0, 1);
  bits(0, 1);
  bits(1, 1); // stop bit
  align();
  return next - out;
}
