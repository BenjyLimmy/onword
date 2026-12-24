"""The models that write down what they hear."""

import json
import sys
import types

import mlx.core as mx
import mlx.nn as nn
import numpy as np

from models import WORD_EAR, model_file

PADDING_S = 0.1  # of silence, put around what an Ear hears
CLIP_SAMPLES = 128000  # 8 s
CLIPS_AT_ONCE = 2


class Ear:
    """wav2vec2 with a letter or sound output and no language model: it writes what it hears, not
    what would make sense."""

    def __init__(self, repo):
        from mlx_audio.stt.models.mms.mms import Model
        from mlx_audio.stt.models.wav2vec.wav2vec import ModelConfig

        self.vocab = json.loads(model_file(repo, "vocab.json").read_text())
        config = json.loads(model_file(repo, "config.json").read_text())
        self.model = Model(ModelConfig.from_dict(config))
        weights = self.model.sanitize(mx.load(str(model_file(repo, "model.safetensors"))))
        self.model.load_weights(
            [
                (name, value.astype(mx.float16))
                for name, value in weights.items()
                if not name.endswith("masked_spec_embed")
            ],
            strict=True,
        )
        self.model.eval()
        mx.eval(self.model.parameters())

    def __call__(self, audio):
        """The probability of every symbol in every 20 ms, from PADDING_S before the sound."""
        padded = np.pad(audio, int(PADDING_S * 16000))
        normal = mx.array((padded - padded.mean()) / (padded.std() + 1e-7))
        out = self.model(normal[None].astype(mx.float16))
        probabilities = mx.softmax(out[0].astype(mx.float32), -1)
        mx.eval(probabilities)
        return np.array(probabilities)


class WordEar:
    """whisper on words cut out of their sentence, in a window of 8 s instead of 30 s: no sentence
    to guess the word from."""

    def __init__(self):
        # only used for features we do not call, and slow to import
        stub = types.SimpleNamespace(jit=lambda *a, **k: lambda f: f, signal=None)
        for name in ("numba", "torch", "scipy"):
            sys.modules.setdefault(name, stub)
        from mlx_whisper import audio, decoding, load_models

        self.audio = audio
        self.decoding = decoding
        folder = model_file(WORD_EAR, "config.json").parent
        self.model = load_models.load_model(str(folder), dtype=mx.float16)
        mx.eval(self.model.parameters())

    def __call__(self, clips):
        """Always as many at once, so that a word is heard the same whatever is asked beside it; two
        cost little more each than eight, and most looks are at one or two."""
        out = []
        for start in range(0, len(clips), CLIPS_AT_ONCE):
            batch = clips[start : start + CLIPS_AT_ONCE]
            filled = batch + [batch[0]] * (CLIPS_AT_ONCE - len(batch))
            out += self._decode(mx.stack([self._mel(clip) for clip in filled]))[: len(batch)]
            mx.clear_cache()
        return out

    def _mel(self, clip):
        padded = mx.array(np.pad(clip, 4800).astype(np.float32))
        fitted = self.audio.pad_or_trim(padded, CLIP_SAMPLES)
        return self.audio.log_mel_spectrogram(fitted, n_mels=self.model.dims.n_mels)

    def _encode(self, mel):
        encoder = self.model.encoder
        x = nn.gelu(encoder.conv2(nn.gelu(encoder.conv1(mel))))
        x = x + encoder._positional_embedding[: x.shape[1]].astype(x.dtype)
        for block in encoder.blocks:
            x, _, _ = block(x)
        return encoder.ln_post(x)

    def _decode(self, mels):
        mel = mels.astype(mx.float16)
        features = self._encode(mel)
        options = self.decoding.DecodingOptions(
            language="en", without_timestamps=True, sample_len=10
        )
        task = self.decoding.DecodingTask(self.model, options)
        task._get_audio_features = lambda _: features
        return [result.text.strip() for result in task.run(mel)]
