"""Assemble the final PawFund demo video (<= 3 minutes) from the recording.

Run after scripts/make_voice.py and scripts/record_demo.py:
    python scripts/assemble_video.py

Inputs : media/demo_raw.webm, media/voice/<scene>.mp3, media/demo_marks.json
Output : media/pawfund_demo.mp4  (1920x1080, H.264 + AAC, chapter lower-thirds)
"""
from __future__ import annotations

import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MEDIA = ROOT / "media"
VOICE = MEDIA / "voice"
RAW = MEDIA / "demo_raw.webm"
MARKS = MEDIA / "demo_marks.json"
ASS = MEDIA / "_demo_titles.ass"
OUT = MEDIA / "pawfund_demo.mp4"


def probe_duration(path: Path) -> float:
    out = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)]
    ).decode().strip()
    return float(out)


def ass_time(sec: float) -> str:
    cs = int(round(sec * 100))
    h, cs = divmod(cs, 360000)
    m, cs = divmod(cs, 6000)
    s, cs = divmod(cs, 100)
    return "%d:%02d:%02d.%02d" % (h, m, s, cs)


def build_ass(marks: dict, end: float) -> None:
    header = """[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Chapter,Segoe UI,36,&H00FFFDF8,&H00FFFDF8,&H00263B33,&H00263B33,-1,0,0,0,100,100,0.3,0,4,16,0,1,60,60,48,1
Style: Tag,Segoe UI,20,&H00F6C56B,&H00F6C56B,&H00263B33,&H00263B33,-1,0,0,0,100,100,1.2,0,1,0,0,9,0,0,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    lines = [header]
    for i, sc in enumerate(marks["scenes"]):
        start = sc["start"] + 0.35
        stop = min(end, start + 5.2)
        text = "{\\fad(300,300)\\pos(64,1008)}%02d  %s" % (i + 1, sc["title"].upper())
        lines.append("Dialogue: 0,%s,%s,Chapter,,0,0,0,,%s\n" % (ass_time(start), ass_time(stop), text))
    # end card tag
    lines.append(
        "Dialogue: 1,%s,%s,Tag,,0,0,0,,{\\fad(400,400)\\pos(64,64)}PawFund \\N{\\fs17\\c&H00E6F0E4&}sandbox demo \\u00b7 synthetic data \\u00b7 models run in your browser}\n"
        % (ass_time(0.2), ass_time(end - 0.2))
    )
    ASS.write_text("".join(lines), encoding="utf-8")


def main() -> None:
    marks = json.loads(MARKS.read_text(encoding="utf-8"))
    raw_dur = probe_duration(RAW)
    offset = marks["video_offset"]
    end = min(raw_dur, offset + marks["end"] + 0.35)
    build_ass(marks, marks["end"] + 0.35)

    cmd = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", str(RAW)]
    for sc in marks["scenes"]:
        cmd += ["-i", str(VOICE / (sc["id"] + ".mp3"))]

    # Audio: delay each narration clip to its scene start (+lead), mix, normalise.
    parts = []
    labels = []
    for i, sc in enumerate(marks["scenes"]):
        delay = int(round((sc["start"] + marks["voice_lead"]) * 1000))
        parts.append(
            "[%d:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,"
            "adelay=%d:all=1[a%d]" % (i + 1, delay, i)
        )
        labels.append("[a%d]" % i)
    parts.append(
        "".join(labels)
        + "amix=inputs=%d:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11,"
        "afade=t=in:st=0:d=0.25,afade=t=out:st=%.2f:d=0.9[aout]" % (len(labels), marks["end"] - 0.6)
    )
    # Video: trim to the planned end, burn chapter lower-thirds, fade in/out.
    ass_path = str(ASS).replace("\\", "/").replace(":", "\\:")
    vf = (
        "trim=start=%.3f:end=%.3f,setpts=PTS-STARTPTS,"
        "ass='%s',fade=t=in:st=0:d=0.45,fade=t=out:st=%.2f:d=0.7,format=yuv420p"
        % (offset, end, ass_path, end - offset - 0.8)
    )
    cmd += [
        "-filter_complex", ";".join(parts),
        "-map", "0:v", "-map", "[aout]",
        "-vf", vf,
        "-t", "%.3f" % (end - offset),
        "-r", "25",
        "-c:v", "libx264", "-preset", "medium", "-crf", "20",
        "-c:a", "aac", "-b:a", "160k", "-ar", "48000",
        "-movflags", "+faststart",
        str(OUT),
    ]
    subprocess.run(cmd, check=True)
    dur = probe_duration(OUT)
    size_mb = OUT.stat().st_size / 1e6
    print("Wrote %s  %.2fs  %.1f MB" % (OUT, dur, size_mb))
    assert dur <= 180.0, "demo video must be <= 3 minutes"


if __name__ == "__main__":
    main()
