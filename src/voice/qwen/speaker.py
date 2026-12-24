"""The voice: Qwen3-TTS."""

import contextlib
import io
import json
import sys
import types

import mlx.core as mx
import numpy as np
import soundfile

from models import SPEECH, model_file
from settings import HERE, VOICES
from store import PROMPT, ROWS
from tokens import VoiceTokenizer

TEMPERATURE = 0.9
LIKELIEST = 50  # codes a pick is made of
REPEATED = 1.5  # how much less likely a code of the last frames gets
REMEMBERED = 64  # frames
FINE_CODES = 1024  # the last codes of the vocabulary are not first codes
CODES = 16  # of a frame of 80 ms
LEAST_FRAMES = 75
FRAMES_PER_TOKEN = 6  # a take that is longer does not stop by itself
REFERENCE_FRAMES = 72
FRAMES_PER_STEP = 32


class GrowingCache:
    """A key-value cache that grows by joining: pure, so it can live in a compiled function."""

    def __init__(self):
        self.keys = None
        self.values = None
        self.offset = 0

    def update_and_fetch(self, keys, values):
        if self.keys is not None:
            keys = mx.concatenate([self.keys, keys], 2)
            values = mx.concatenate([self.values, values], 2)
        self.keys = keys
        self.values = values
        self.offset = keys.shape[2]
        return keys, values


@contextlib.contextmanager
def _transformers_stub(tokenizer):
    """The library would import transformers (and torch) only for this tokenizer, which costs more
    than the model: it gets ours."""
    auto = types.SimpleNamespace(from_pretrained=lambda *_, **__: tokenizer)
    sys.modules["transformers"] = types.SimpleNamespace(AutoTokenizer=auto)
    yield
    del sys.modules["transformers"]


def _load_model():
    folder = model_file(SPEECH, "config.json").parent
    with _transformers_stub(VoiceTokenizer(folder)):
        from mlx_audio.tts.models.qwen3_tts import Model, ModelConfig

        with contextlib.redirect_stdout(io.StringIO()):
            config = json.loads((folder / "config.json").read_text())
            model = Model(ModelConfig.from_dict(config))
            weights = model.sanitize(mx.load(str(folder / "model.safetensors")))
            model.load_weights(list(weights.items()), strict=True)
            mx.eval(model.parameters())
            return Model.post_load_hook(model, folder) or model


def _pick(logits, keys):
    """One of the likeliest codes for each row, by its own random numbers."""
    logits = logits.astype(mx.float32) / TEMPERATURE
    least = mx.sort(logits, axis=-1)[:, -LIKELIEST][:, None]
    logits = mx.where(logits < least, -mx.inf, logits)
    noise = mx.vmap(lambda key: mx.random.gumbel((logits.shape[-1],), key=key))(keys)
    return mx.argmax(logits + noise, axis=-1)[:, None]


def _frame_keys(keys, t):
    """The random numbers of frame t: one key for each row and code."""
    mixed = t * 2654435761 & 0xFFFFFFFF
    return mx.stack(
        [mx.random.split(mx.array([a ^ mixed, b], mx.uint32), CODES) for a, b in keys]
    )


class Speaker:
    """ROWS takes at a time. Every row has its own random numbers and every batch the same shape, so
    a take depends on its text, voice and seed only, not on what is spoken beside it."""

    def __init__(self):
        self.model = _load_model()
        self.config = self.model.config.talker_config
        self.reference_codes = {}
        self.references = {
            who: mx.array(soundfile.read(HERE / voice["reference"], dtype="float32")[0])
            for who, voice in VOICES.items()
        }
        size = self.config.vocab_size
        self.banned = mx.arange(size) >= size - FINE_CODES
        self.banned[self.config.codec_eos_token_id] = False
        self.frame = mx.compile(self._frame)

    def _frame(self, logits, hidden, seen, keys):
        """One frame of 80 ms: its first code from the big model, the 15 finer ones from the small
        one, and the next input."""
        talker = self.model.talker
        predictor = talker.code_predictor
        logits = logits.astype(mx.float32)
        weakened = mx.where(logits < 0, logits * REPEATED, logits / REPEATED)
        logits = mx.where(seen, weakened, logits)
        code = _pick(mx.where(self.banned, -mx.inf, logits), keys[:, 0])
        codes = [code]
        cache = [GrowingCache() for _ in predictor.model.layers]
        embedding = talker.get_input_embeddings()(code)
        x = mx.concatenate([hidden, embedding], 1)
        for step in range(self.config.num_code_groups - 1):
            out, _, _ = predictor(x, cache=cache, generation_step=step)
            code = _pick(out[:, -1], keys[:, step + 1])
            codes.append(code)
            x = predictor.codec_embedding[step](code)
            embedding = embedding + x
        return mx.concatenate(codes, 1), embedding

    def _prompts(self, rows):
        """The inputs of all rows, padded in front to one length; the mask; and what stands for
        "nothing more to say"."""
        prompts = []
        for who, text, _ in rows:
            prompt, pad, _, self.reference_codes[who] = self.model._prepare_icl_generation_inputs(
                text,
                ref_audio=self.references[who],
                ref_text=VOICES[who]["reference_text"],
                language="english",
            )
            prompts.append(prompt)
        length = max(PROMPT, *(-(-prompt.shape[1] // 128) * 128 for prompt in prompts))
        padded = []
        mask = np.ones((len(rows), length), np.float32)
        for i, prompt in enumerate(prompts):
            missing = length - prompt.shape[1]
            zeros = mx.zeros((1, missing, prompt.shape[2]), prompt.dtype)
            padded.append(mx.concatenate([zeros, prompt], 1))
            mask[i, :missing] = 0
        return mx.concatenate(padded), mx.array(mask), pad

    def _longest(self, text):
        """Frames after which a take is stopped."""
        return max(LEAST_FRAMES, len(self.model.tokenizer.encode(text)) * FRAMES_PER_TOKEN)

    def speak(self, rows):
        """rows: [(who, text, seed)], at most ROWS. Returns [(audio at 24 kHz, whether it ended by
        itself)]."""
        full = rows + [rows[0]] * (ROWS - len(rows))
        x, mask, pad = self._prompts(full)
        cache = self.model.talker.make_cache()
        longest = [self._longest(text) for _, text, _ in full]
        keys = [np.array(mx.random.key(seed)).tolist() for _, _, seed in full]
        frames = [[] for _ in full]
        done = [i >= len(rows) for i in range(ROWS)]
        ended = [False] * ROWS
        seen = np.zeros((ROWS, self.config.vocab_size), bool)
        for t in range(max(longest)):
            logits, hidden = self.model.talker(x, cache=cache, attention_mask=mask)
            codes, embedding = self.frame(
                logits[:, -1], hidden[:, -1:], mx.array(seen), _frame_keys(keys, t)
            )
            x = pad + embedding
            mask = mx.concatenate([mask, mx.ones((ROWS, 1))], 1)
            mx.eval(codes, x)
            codes = np.array(codes)
            for i in range(ROWS):
                if done[i]:
                    continue
                is_end = bool(codes[i, 0] == self.config.codec_eos_token_id)
                if is_end or len(frames[i]) >= longest[i]:
                    done[i] = True
                    ended[i] = is_end
                    continue
                frames[i].append(codes[i])
                seen[i] = False
                seen[i][[int(frame[0]) for frame in frames[i][-REMEMBERED:]]] = True
            if all(done):
                break
        del cache, x, mask
        mx.clear_cache()
        return [
            (self._sound(who, np.array(codes, np.int32).reshape(-1, CODES)), by_itself)
            for (who, _, _), codes, by_itself in zip(rows, frames, ended)
        ]

    def _sound(self, who, codes):
        """Codes to samples, a few frames a step, after the last frames of the reference: the same
        samples as in one pass, in a third of the time and memory."""
        decoder = self.model.speech_tokenizer.decoder
        reference = np.array(self.reference_codes[who])[0].T[-REFERENCE_FRAMES:]
        x = mx.array(np.concatenate([reference, codes]).T)[None]
        decoder.reset_streaming_state()
        out = []
        for start in range(0, x.shape[2], FRAMES_PER_STEP):
            samples = decoder.streaming_step(x[..., start : start + FRAMES_PER_STEP])
            mx.eval(samples)
            out.append(np.array(samples)[0, 0])
        decoder.reset_streaming_state()
        mx.clear_cache()
        return np.concatenate(out)[len(reference) * decoder.total_upsample :].astype(np.float32)
