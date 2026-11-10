"""Make the sky-blue voice with the pipeline's own Edge TTS code (free, no key).

Voice en-US-AndrewNeural, rate +12% (the default in verticals/tts.py _edge_tts_generate).
Run from the repo root with the 3D repo's python:
  venv/Scripts/python.exe kit/storyboards/sky-blue/make_voice.py
"""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[2]))

from verticals.tts import generate_voiceover  # noqa: E402

script = (HERE / "script-final.txt").read_text(encoding="utf-8").strip()
out = generate_voiceover(script, HERE, lang="en", provider="edge",
                         voice_config={"voice_id": "en-US-AndrewNeural"})
target = HERE / "voice.mp3"
target.unlink(missing_ok=True)
Path(out).replace(target)
print("Saved:", target, target.stat().st_size, "bytes")
