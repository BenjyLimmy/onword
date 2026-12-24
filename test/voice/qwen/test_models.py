"""Which files of the models are looked for, and what is said when one is missing."""

import contextlib
import io
import sys
import types
import unittest
from unittest import mock

import models
import voice
from support import temp_folder


class ModelFiles(unittest.TestCase):
    def setUp(self):
        self.hub = temp_folder(self)
        stand_in = mock.patch.object(models, "HUB", self.hub)
        stand_in.start()
        self.addCleanup(stand_in.stop)

    def put(self, repo, commit, name):
        file = self.hub / f"models--{repo.replace('/', '--')}" / "snapshots" / commit / name
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text("x")
        return file

    def fetch(self, download):
        hub = types.SimpleNamespace(hf_hub_download=download)
        with mock.patch.dict(sys.modules, huggingface_hub=hub):
            models.fetch_models()

    def fetch_all(self):
        """Fetches from a hub that has every file, and returns what it was asked for."""
        asked = []

        def download(repo, name, revision, cache_dir):
            self.assertEqual(cache_dir, self.hub)
            asked.append((repo, name, revision))
            [files] = [files for files in models.MODELS[repo] if name in files.names]
            self.put(repo, files.commit, name)

        self.fetch(download)
        return asked

    def test_without_a_file_every_model_is_missing(self):
        self.assertEqual(models.missing_models(), list(models.MODELS))

    def test_a_model_is_missing_until_its_last_file_is_there(self):
        self.fetch_all()
        self.assertEqual(models.missing_models(), [])
        weights = models.model_file(models.SPEECH, "model.safetensors")
        weights.unlink()
        self.assertEqual(models.missing_models(), [models.SPEECH])
        self.assertEqual(
            [name for _, name, _ in self.fetch_all()], ["model.safetensors"], "only that one"
        )

    def test_a_file_of_another_commit_is_not_used(self):
        self.put(models.WORD_EAR, "another", "config.json")
        with self.assertRaises(SystemExit):
            models.model_file(models.WORD_EAR, "config.json")

    def test_a_file_that_is_not_the_one_that_is_meant_ends_the_fetching(self):
        def download(repo, name, revision, cache_dir):
            self.put(repo, "another", name)

        with self.assertRaisesRegex(SystemExit, "is not the file of commit"):
            self.fetch(download)

    def test_look_names_what_is_missing_and_ends_with_one(self):
        with contextlib.redirect_stdout(io.StringIO()) as printed:
            self.assertEqual(voice.look(), 1)
            self.assertEqual(printed.getvalue().split(), list(models.MODELS))
            self.fetch_all()
            self.assertEqual(voice.look(), 0)
