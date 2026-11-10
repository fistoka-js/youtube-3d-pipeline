"""Word timings for the sky-blue voice, using the pipeline's own Whisper step.

Uses verticals/captions.py (_whisper_word_timestamps: Whisper "base", word timestamps,
then text aligned to the real script, times kept from Whisper). Writes words.json in the
same format as the chameleon storyboard's "words" ({text, start, end}) and a report of
every word where Whisper's text differed from the script (reconciliation.txt).

Run with a python that has openai-whisper (the Pexels venv python is only EXECUTED, nothing is
written there; -B stops bytecode files):
  <python> -B kit/storyboards/sky-blue/make_words.py
"""
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[2]))

import verticals.captions as cap  # noqa: E402

script = (HERE / "script-final.txt").read_text(encoding="utf-8").strip()

seen = {}
_orig_align = cap._align_to_script


def _spy(whisper_words, script_text):
    seen["raw"] = [dict(w) for w in whisper_words]
    out = _orig_align(whisper_words, script_text)
    seen["aligned"] = [dict(w) for w in out]
    return out


cap._align_to_script = _spy
words = cap._whisper_word_timestamps(HERE / "voice.mp3", "en", script)

json.dump([{"text": w["word"], "start": round(w["start"], 3), "end": round(w["end"], 3)} for w in words],
          open(HERE / "words.json", "w", encoding="utf-8"), indent=1, ensure_ascii=False)

norm = cap._normalize_word
raw = seen["raw"]
lines = []
lines.append(f"Whisper raw words: {len(raw)}; words after alignment: {len(seen['aligned'])}; "
             f"final caption words: {len(words)}; script words: {len(script.split())}")
raw_txt = " ".join(norm(w["word"]) for w in raw)
lines.append("")
lines.append("Whisper raw text (normalised): " + raw_txt)
lines.append("")
import difflib
sw = [norm(w) for w in script.split()]
rw = [norm(w["word"]) for w in raw]
for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, rw, sw, autojunk=False).get_opcodes():
    if tag != "equal":
        lines.append(f"{tag}: whisper={' '.join(w['word'] for w in raw[i1:i2])!r} "
                     f"-> script={' '.join(script.split()[j1:j2])!r} "
                     f"(at {raw[i1]['start']:.2f}s)" if i1 < len(raw) else f"{tag}: at end")
(HERE / "reconciliation.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")
print("\n".join(lines))
print("words.json:", len(words), "words; last end", words[-1]["end"])
