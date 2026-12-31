"""Generate the demo voice-over clips with edge-tts (requires network + edge-tts).

Run from the pawfund repository root:
    python scripts/make_voice.py

Reads scripts/demo_script.json and writes media/voice/<scene>.mp3, retrying
transient network failures and rejecting truncated audio.
"""
from __future__ import annotations

import asyncio
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SPEC = ROOT / "scripts" / "demo_script.json"
OUT = ROOT / "media" / "voice"


def duration(path: Path) -> float:
    out = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)]
    ).decode().strip()
    return float(out)


async def synth(text: str, voice: str, rate: str, path: Path, words: int) -> float:
    import edge_tts

    last = None
    for attempt in range(5):
        try:
            await edge_tts.Communicate(text, voice, rate=rate).save(str(path))
            dur = duration(path)
            # ~0.3-0.45 s/word for this voice; anything under 0.2 s/word is truncated.
            if dur >= words * 0.2 and path.stat().st_size > 5000:
                return dur
            last = RuntimeError("suspiciously short audio (%.2fs for %d words)" % (dur, words))
        except Exception as exc:  # network hiccups happen
            last = exc
        await asyncio.sleep(2 + attempt * 2)
    raise RuntimeError("TTS failed for %s: %s" % (path.name, last))


async def main() -> None:
    spec = json.loads(SPEC.read_text(encoding="utf-8"))
    OUT.mkdir(parents=True, exist_ok=True)
    total = 0.0
    for sc in spec["scenes"]:
        path = OUT / (sc["id"] + ".mp3")
        words = len(sc["narration"].split())
        if path.exists() and path.stat().st_size > 5000:
            dur = duration(path)
            if dur >= words * 0.2:
                total += dur
                print("%-9s %6.2fs (cached)" % (sc["id"], dur))
                continue
        dur = await synth(sc["narration"], spec["voice"], spec["rate"], path, words)
        total += dur
        print("%-9s %6.2fs" % (sc["id"], dur), flush=True)
        await asyncio.sleep(0.8)
    print("Total narration: %.1fs" % total)


if __name__ == "__main__":
    asyncio.run(main())
