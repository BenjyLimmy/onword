"""The tokenizer of the voice, built from its own files."""

import json

from tokenizers import AddedToken, Regex, Tokenizer, models, normalizers, pre_tokenizers

WORD_PATTERN = (
    r"(?i:'s|'t|'re|'ve|'m|'ll|'d)"
    r"|[^\r\n\p{L}\p{N}]?\p{L}+"
    r"|\p{N}"
    r"| ?[^\s\p{L}\p{N}]+[\r\n]*"
    r"|\s*[\r\n]+"
    r"|\s+(?!\S)"
    r"|\s+"
)


class VoiceTokenizer:
    def __init__(self, folder):
        vocabulary = models.BPE.from_file(str(folder / "vocab.json"), str(folder / "merges.txt"))
        self.tokenizer = Tokenizer(vocabulary)
        self.tokenizer.normalizer = normalizers.NFC()
        self.tokenizer.pre_tokenizer = pre_tokenizers.Sequence(
            [
                pre_tokenizers.Split(Regex(WORD_PATTERN), "isolated"),
                pre_tokenizers.ByteLevel(add_prefix_space=False, use_regex=False),
            ]
        )
        config = json.loads((folder / "tokenizer_config.json").read_text())
        added = sorted(config["added_tokens_decoder"].items(), key=lambda token: int(token[0]))
        self.tokenizer.add_special_tokens(
            [AddedToken(token["content"], special=True, normalized=False) for _, token in added]
        )

    def encode(self, text):
        return self.tokenizer.encode(text, add_special_tokens=False).ids
