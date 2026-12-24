# /// script
# requires-python = ">=3.11,<3.13"
# dependencies = [
#     "espeakng-loader==0.2.4",
#     "numpy==2.2.6",
#     "phonemizer-fork==3.3.2",
#     "scipy==1.18.1",
#     "soundfile==0.14.0",
# ]
# ///
"""Runs the tests of the built-in voice. They load no model and speak nothing.

uv run run.py                all of them
uv run run.py test_turn      one file"""

import pathlib
import sys
import unittest

HERE = pathlib.Path(__file__).resolve().parent
VOICE = HERE.parents[2] / "src/voice/qwen"

if __name__ == "__main__":
    sys.path.insert(0, str(VOICE))
    asked = sys.argv[1:] or ["discover", "--start-directory", str(HERE)]
    unittest.main(module=None, argv=[sys.argv[0], *asked])
