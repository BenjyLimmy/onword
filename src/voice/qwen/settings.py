"""What the modules of the voice share."""

import json
import pathlib

HERE = pathlib.Path(__file__).resolve().parent
SAMPLE_RATE = 24000
CONFIG = json.loads((HERE / "voices.json").read_text())
VOICES = CONFIG["voices"]
