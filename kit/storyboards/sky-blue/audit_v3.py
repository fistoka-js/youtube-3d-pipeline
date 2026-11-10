"""Audit the sky-blue script after two wording changes (stage 3).

Loads the saved research (draft-output.json) and the v2 script (draft-output-v2.json),
applies exactly two replacements, runs the pipeline's audit step, saves
draft-output-v3.json and prints the full script and the audit result.
Run from the repo root: venv/Scripts/python.exe kit/storyboards/sky-blue/audit_v3.py
"""
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]
sys.path.insert(0, str(REPO))  # so "verticals" can be imported when run as a file

from verticals.draft import _call_claude  # noqa: E402
from verticals.fact_check import audit_script  # noqa: E402

TOPIC = "Why is the sky blue?"

OLD_1 = "Red barely deflects at all and passes straight through."
NEW_1 = "Red light is scattered much less, so most of it passes straight through."
OLD_2 = "By then, almost all the blue has scattered away, and only red and orange survive the journey to your eyes."
NEW_2 = "By then, most of the blue has scattered away, and mostly red and orange reach your eyes."


def main():
    research = json.load(open(HERE / "draft-output.json", encoding="utf-8"))["research"]
    script = json.load(open(HERE / "draft-output-v2.json", encoding="utf-8"))["script"]

    assert OLD_1 in script, "first original sentence not found in v2 script"
    assert OLD_2 in script, "second original sentence not found in v2 script"
    script = script.replace(OLD_1, NEW_1).replace(OLD_2, NEW_2)

    audit = audit_script(script, research, TOPIC, llm_call=_call_claude)

    out = HERE / "draft-output-v3.json"
    with open(out, "w", encoding="utf-8") as f:
        json.dump({"script": script, "audit": audit}, f, indent=2, ensure_ascii=False)

    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    print(script)
    print()
    print(json.dumps(audit, indent=1, ensure_ascii=False))
    print()
    print("Saved:", out)


if __name__ == "__main__":
    main()
