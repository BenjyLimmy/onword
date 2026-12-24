"""The models of the voice: one of them speaks, three listen. They are fetched once.

Each file is taken at one commit of its repository, so that the same line sounds the same, and is
judged the same, on every computer."""

import os
import pathlib
import sys
from typing import NamedTuple

from settings import CONFIG

SPEECH = CONFIG["speech_model"]
SOUND_EAR = "facebook/wav2vec2-lv-60-espeak-cv-ft"
LETTER_EAR = "facebook/wav2vec2-large-960h-lv60-self"
WORD_EAR = "mlx-community/whisper-large-v3-turbo"


class Files(NamedTuple):
    """Files of one commit. `ref` is asked for when a commit cannot be asked for by its hash."""

    commit: str
    names: list
    ref: str | None = None


MODELS = {
    SPEECH: [
        Files(
            "a6eb4f68e4b056f1215157bb696209bc82a6db48",
            [
                "config.json",
                "generation_config.json",
                "merges.txt",
                "model.safetensors",
                "model.safetensors.index.json",
                "preprocessor_config.json",
                "speech_tokenizer/config.json",
                "speech_tokenizer/configuration.json",
                "speech_tokenizer/model.safetensors",
                "speech_tokenizer/preprocessor_config.json",
                "tokenizer_config.json",
                "vocab.json",
            ],
        )
    ],
    # the safe form of the weights of these two lies in a pull request of their repository
    SOUND_EAR: [
        Files("ae45363bf3413b374fecd9dc8bc1df0e24c3b7f4", ["config.json", "vocab.json"]),
        Files("0c380a877907192512147c466ead03055f200cad", ["model.safetensors"], "refs/pr/4"),
    ],
    LETTER_EAR: [
        Files("54074b1c16f4de6a5ad59affb4caa8f2ea03a119", ["config.json", "vocab.json"]),
        Files("bdb144224e9bb4a242a52f223186f120f6589a6b", ["model.safetensors"], "refs/pr/5"),
    ],
    WORD_EAR: [
        Files(
            "a4aaeec0636e6fef84abdcbe3544cb2bf7e9f6fb", ["config.json", "weights.safetensors"]
        )
    ],
}


def _hub():
    """Where every program keeps what it fetches from Hugging Face."""
    told = os.environ
    caches = told.get("XDG_CACHE_HOME") or "~/.cache"
    home = told.get("HF_HOME") or f"{caches}/huggingface"
    return pathlib.Path(told.get("HF_HUB_CACHE") or f"{home}/hub").expanduser()


HUB = _hub()


def _place_of(repo, commit, name):
    return HUB / f"models--{repo.replace('/', '--')}" / "snapshots" / commit / name


def model_file(repo, name):
    for files in MODELS[repo]:
        file = _place_of(repo, files.commit, name)
        if name in files.names and file.exists():
            return file
    return sys.exit(f"{repo}: {name} is not in {HUB}")


def _missing_files():
    return [
        (repo, files, name)
        for repo, parts in MODELS.items()
        for files in parts
        for name in files.names
        if not _place_of(repo, files.commit, name).exists()
    ]


def missing_models():
    """The models of which a file is missing."""
    return list(dict.fromkeys(repo for repo, _, _ in _missing_files()))


def fetch_models():
    """Fetches what is missing. Ends the program when a file is not the one that is meant."""
    from huggingface_hub import hf_hub_download

    for repo, files, name in _missing_files():
        hf_hub_download(repo, name, revision=files.ref or files.commit, cache_dir=HUB)
        if not _place_of(repo, files.commit, name).exists():
            sys.exit(f"{repo}: {name} is not the file of commit {files.commit} any more")
