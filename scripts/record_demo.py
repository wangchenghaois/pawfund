"""Record the PawFund product demo (silent screen capture + scene timings).

Run after scripts/make_voice.py (it reads narration durations from media/voice):
    python scripts/record_demo.py

Outputs:
    media/demo_raw.webm   Playwright screen recording (1920x1080)
    media/demo_marks.json scene start times, voice durations and video offset

The companion scripts/assemble_video.py mixes the voice-over and encodes
media/pawfund_demo.mp4 (<= 3 minutes).
"""
from __future__ import annotations

import asyncio
import json
import shutil
import subprocess
import time
from pathlib import Path

from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[1]
URL = (ROOT / "app" / "index.html").resolve().as_uri()
SPEC = json.loads((ROOT / "scripts" / "demo_script.json").read_text(encoding="utf-8"))
VOICE = ROOT / "media" / "voice"
RAW = ROOT / "media" / "demo_raw.webm"
MARKS = ROOT / "media" / "demo_marks.json"
TMP_VIDEO = ROOT / "media" / "_video_tmp"
VOICE_LEAD = 0.35          # seconds after scene start before narration begins
SCENE_PAD = 0.75           # extra hold after narration finishes
TAIL = 1.0

CURSOR_JS = """
(() => {
  const install = () => {
    if (document.getElementById('pfDemoCursor')) return;
    const c = document.createElement('div');
    c.id = 'pfDemoCursor';
    c.style.cssText = 'position:fixed;left:960px;top:600px;width:24px;height:24px;border-radius:50%;border:3px solid #EF6C4D;background:rgba(239,108,77,.28);box-shadow:0 3px 12px rgba(0,0,0,.32),0 0 0 2px rgba(255,255,255,.65) inset;z-index:2147483647;pointer-events:none;transform:translate(-50%,-50%);transition:width .12s,height .12s,background .12s;';
    document.documentElement.appendChild(c);
    window.addEventListener('mousemove', (e) => { c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; }, true);
    window.addEventListener('mousedown', () => { c.style.width='34px'; c.style.height='34px'; c.style.background='rgba(239,108,77,.55)'; }, true);
    window.addEventListener('mouseup', () => { c.style.width='24px'; c.style.height='24px'; c.style.background='rgba(239,108,77,.28)'; }, true);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
})();
"""


def voice_duration(scene_id: str) -> float:
    out = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(VOICE / (scene_id + ".mp3"))]
    ).decode().strip()
    return float(out)


class Recorder:
    def __init__(self, page):
        self.page = page
        self.created = time.monotonic()
        self.t0 = None
        self.marks = []

    def start(self):
        self.t0 = time.monotonic()

    def elapsed(self):
        return time.monotonic() - self.t0

    def begin_scene(self, scene, narr_dur):
        self.scene_start = self.elapsed()
        self.marks.append({
            "id": scene["id"],
            "title": scene["title"],
            "narration": scene["narration"],
            "start": round(self.scene_start, 3),
            "voice_duration": round(narr_dur, 3),
        })
        print("scene %-9s start %6.2fs (voice %.2fs)" % (scene["id"], self.scene_start, narr_dur), flush=True)

    async def wait_until(self, target, narr_dur):
        """Wait until `target` seconds after this scene started."""
        planned = self.scene_start + target
        remain = planned - self.elapsed()
        if remain > 0:
            await asyncio.sleep(remain)
        print("  -> scene done at %6.2fs (planned %6.2fs, voice ends %.2fs)" % (
            self.elapsed(), planned, self.scene_start + VOICE_LEAD + narr_dur), flush=True)

    async def click(self, selector, nth=0, post=0.45, steps=16):
        loc = self.page.locator(selector).nth(nth)
        await loc.scroll_into_view_if_needed()
        await self.page.wait_for_timeout(160)
        box = await loc.bounding_box()
        if not box:
            raise RuntimeError("no bounding box for " + selector)
        x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
        await self.page.mouse.move(x, y, steps=steps)
        await self.page.wait_for_timeout(140)
        await self.page.mouse.down()
        await self.page.wait_for_timeout(70)
        await self.page.mouse.up()
        await self.page.wait_for_timeout(int(post * 1000))

    async def hover(self, selector, nth=0, dx=0, dy=0, steps=18, settle=0.25):
        loc = self.page.locator(selector).nth(nth)
        await loc.scroll_into_view_if_needed()
        await self.page.wait_for_timeout(120)
        box = await loc.bounding_box()
        if not box:
            return
        x = min(max(2, box["x"] + box["width"] / 2 + dx), 1916)
        y = min(max(2, box["y"] + box["height"] / 2 + dy), 1076)
        await self.page.mouse.move(x, y, steps=steps)
        await self.page.wait_for_timeout(int(settle * 1000))

    async def scroll_to(self, selector, offset=90, wait=0.9, nth=0, smooth=True):
        await self.page.evaluate(
            """([sel, off, nth, smooth]) => {
                const el = document.querySelectorAll(sel)[nth];
                if (!el) return;
                const y = Math.max(0, el.getBoundingClientRect().top + window.scrollY - off);
                window.scrollTo({ top: y, behavior: smooth ? 'smooth' : 'auto' });
            }""",
            [selector, offset, nth, smooth],
        )
        await self.page.wait_for_timeout(int(wait * 1000))

    async def scroll_to_text(self, selector, text, offset=90, wait=0.9, smooth=True):
        await self.page.evaluate(
            """([sel, txt, off, smooth]) => {
                const el = Array.from(document.querySelectorAll(sel)).find((e) => e.textContent.includes(txt));
                if (!el) return;
                const y = Math.max(0, el.getBoundingClientRect().top + window.scrollY - off);
                window.scrollTo({ top: y, behavior: smooth ? 'smooth' : 'auto' });
            }""",
            [selector, text, offset, smooth],
        )
        await self.page.wait_for_timeout(int(wait * 1000))

    async def type_into(self, selector, text, delay=35, clear=True, post=0.25):
        loc = self.page.locator(selector)
        await loc.scroll_into_view_if_needed()
        await self.page.wait_for_timeout(200)
        box = await loc.bounding_box()
        await self.page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2, steps=14)
        await self.page.wait_for_timeout(120)
        await self.page.mouse.down()
        await self.page.wait_for_timeout(60)
        await self.page.mouse.up()
        await self.page.wait_for_timeout(150)
        if clear:
            await self.page.keyboard.press("Control+A")
            await self.page.wait_for_timeout(80)
        await self.page.keyboard.type(text, delay=delay)
        await self.page.wait_for_timeout(int(post * 1000))


async def main():
    durations = {sc["id"]: voice_duration(sc["id"]) for sc in SPEC["scenes"]}
    TMP_VIDEO.mkdir(parents=True, exist_ok=True)
    for f in TMP_VIDEO.glob("*"):
        if f.is_file():
            f.unlink()

    async with async_playwright() as p:
        browser = await p.chromium.launch(channel="chrome", headless=True)
        ctx = await browser.new_context(
            viewport={"width": 1920, "height": 1080},
            record_video_dir=str(TMP_VIDEO),
            record_video_size={"width": 1920, "height": 1080},
            accept_downloads=True,
        )
        await ctx.add_init_script(CURSOR_JS)
        page = await ctx.new_page()
        video = page.video
        await page.goto(URL, wait_until="load")
        await page.evaluate("localStorage.clear()")
        await page.goto(URL + "#give", wait_until="load")
        await page.wait_for_timeout(1800)
        await page.mouse.move(760, 620, steps=8)
        rec = Recorder(page)
        rec.start()
        scenes = {s["id"]: s for s in SPEC["scenes"]}

        # ---------------- scene 0: intro / hero ----------------
        sc = scenes["intro"]; d = durations["intro"]; rec.begin_scene(sc, d)
        await rec.hover(".hero h1", settle=0.9)
        await rec.hover(".hero-float", settle=1.0)
        await rec.hover(".hero-actions .btn-primary", settle=0.8)
        await rec.hover(".how-strip", settle=0.9)
        await rec.wait_until(d + SCENE_PAD, d)

        # ---------------- scene 1: personas & pet grid ----------------
        sc = scenes["personas"]; d = durations["personas"]; rec.begin_scene(sc, d)
        await rec.scroll_to(".snapshot", 105, wait=1.0)
        for pid, hold in [("daniel", 1.05), ("maya", 1.05), ("lim", 1.05), ("sofia", 1.05), ("aina", 1.05)]:
            await rec.click('[data-pf="switch-persona"][data-persona="%s"]' % pid, post=hold)
        await rec.scroll_to("#petGrid", 80, wait=1.1)
        await rec.hover('.pet-card[data-pet-card="luna"]', dy=-40, settle=1.4)
        await rec.hover('.pet-card[data-pet-card="ciku"]', dy=-30, settle=1.0)
        await rec.wait_until(d + SCENE_PAD, d)

        # ---------------- scene 2: care moment -> personalised ask ----------------
        sc = scenes["ask"]; d = durations["ask"]; rec.begin_scene(sc, d)
        await rec.click('.pet-card[data-pet-card="ciku"] [data-pf="open-care"]', post=1.0)
        await rec.click('[data-pf="care-action"][data-care-action="virtual_care"]', post=1.6)
        await rec.click('[data-pf="care-to-ask"]', post=1.4)
        await rec.click(".why-box summary", post=1.6)
        await rec.hover(".why-box .mini-table tr", nth=2, settle=1.1)
        await rec.hover(".why-box .mini-table tr", nth=4, settle=1.0)
        await rec.hover(".why-box .mini-table tr", nth=1, settle=1.0)
        await rec.hover(".quiet-note", settle=1.2)
        await rec.wait_until(d + SCENE_PAD, d)

        # ---------------- scene 3: checkout, top-up, PawPal, receipt ----------------
        sc = scenes["checkout"]; d = durations["checkout"]; rec.begin_scene(sc, d)
        await rec.click('[data-pf="care-to-checkout"]', post=1.3)
        await rec.click("label.toggle-row", nth=0, post=1.15)
        await rec.click("label.toggle-row", nth=1, post=1.05)
        await rec.hover(".breakdown", dy=30, settle=1.3)
        await rec.click('[data-pf="care-pay"]', post=1.75)
        await rec.hover(".receipt-callout", nth=0, settle=1.5)
        await rec.hover(".receipt-box .b-row.net", settle=1.1)
        await rec.hover(".receipt-impact", settle=1.0)
        await rec.click('[data-pf="care-done"]', post=0.9)
        await rec.wait_until(d + SCENE_PAD, d)

        # ---------------- scene 4: shelter console with fresh inputs ----------------
        sc = scenes["shelter"]; d = durations["shelter"]; rec.begin_scene(sc, d)
        await rec.click('nav a[href="#shelter"]', post=1.1)
        await rec.click('[data-sa="switch-shelter"][data-shelter="sh2"]', post=0.8)
        await rec.scroll_to("#intakeForm", 215, wait=0.9)
        await rec.type_into("#inName", "TestPup", delay=70, clear=True)
        await rec.type_into("#inAge", "90", delay=90, clear=True, post=0.3)
        await rec.click("#inHealth", post=0.25)
        await page.locator("#inHealth").select_option("3")
        await page.wait_for_timeout(350)
        await rec.type_into("#inDescription", "TestPup is a senior dog who needs daily medicine and a quiet home.", delay=14, clear=True)
        await rec.hover("#inDescription", dy=20, settle=0.7)
        # bring the live preview into view
        await rec.page.evaluate("() => { const el = document.querySelector('#intakePreview'); const bottom = el.getBoundingClientRect().bottom + window.scrollY; window.scrollTo({ top: Math.max(0, bottom - 890), behavior: 'smooth' }); }")
        await page.wait_for_timeout(1100)
        await rec.hover("#inPreview, #intakePreview", settle=1.7)
        await rec.hover("#intakeForm .intake-actions", settle=1.0)
        await rec.click('[data-sa="add-pet"]', post=1.8)
        await rec.hover(".queue-table tbody tr", nth=0, settle=1.3)
        await rec.scroll_to_text(".panel", "Follow every ringgit", 90, wait=1.1)
        await rec.hover(".payout-box .p-amount", settle=0.6)
        await rec.click('[data-sa="payout"]', post=1.0)
        await rec.click('[data-sa="export-csv"]', post=0.9)
        await rec.wait_until(d + SCENE_PAD, d)

        # ---------------- scene 5: Model Lab ----------------
        sc = scenes["lab"]; d = durations["lab"]; rec.begin_scene(sc, d)
        await rec.click('nav a[href="#lab"]', post=1.2)
        await rec.scroll_to(".lab-section", 85, wait=1.2)
        await rec.hover(".metric-grid .metric-card", nth=0, settle=1.8)
        await rec.hover(".metric-grid .metric-card", nth=4, settle=1.2)
        await rec.scroll_to(".lab-section .two-col", 90, wait=1.1)
        await rec.hover(".chart-svg", settle=1.8)
        await rec.hover(".lab-section .two-col table", nth=1, settle=1.4)
        await rec.scroll_to_text(".panel", "What is the right ask for this supporter", 85, wait=1.2)
        await rec.hover(".panel table", nth=2, dy=40, settle=2.0)
        await rec.scroll_to_text(".panel", "Off-policy evaluation", 220, wait=1.1)
        await rec.hover(".panel table", nth=2, dy=10, settle=1.2)
        # simulator
        await rec.scroll_to("#simForm", 190, wait=1.2)
        await rec.click('[data-lab="sim-persona"][data-persona="maya"]', post=1.5)
        await rec.hover(".sim-result", settle=1.0)

        # animate a slider so viewers see the policy respond live
        await rec.page.evaluate(
            """async () => {
                const el = document.getElementById('simPrior');
                const set = (v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); };
                const start = +el.value;
                for (let v = start; v >= 0; v--) { set(v); await new Promise((r) => setTimeout(r, 55)); }
                await new Promise((r) => setTimeout(r, 500));
                for (let v = 0; v <= 14; v++) { set(v); await new Promise((r) => setTimeout(r, 60)); }
            }"""
        )
        await page.wait_for_timeout(700)
        await rec.hover(".sim-result .sim-best-line", settle=1.4)
        await rec.click('[data-lab="sim-persona"][data-persona="aina"]', post=1.5)
        await rec.hover(".arm-cards", settle=1.4)
        await rec.wait_until(d + SCENE_PAD, d)

        # ---------------- scene 6: money flow, unit economics, pilot, close ----------------
        sc = scenes["money"]; d = durations["money"]; rec.begin_scene(sc, d)
        await rec.click('nav a[href="#money"]', post=1.2)
        await rec.scroll_to_text(".section-head", "Who pays, and how the money reaches", 85, wait=1.2)
        await rec.hover(".flow-node", nth=0, settle=1.4)
        await rec.hover(".flow-node", nth=1, settle=1.3)
        await rec.hover(".flow-node", nth=2, settle=1.3)
        await rec.hover(".subflows", settle=1.0)
        await rec.scroll_to_text(".section-head", "RM25.20 a month to run 1,000 active users", 85, wait=1.2)
        await rec.hover(".metric-grid .metric-card", nth=0, settle=1.5)
        await rec.hover(".metric-grid .metric-card", nth=3, settle=1.2)
        await rec.hover(".panel table", nth=1, dy=40, settle=1.6)
        await rec.scroll_to_text(".panel", "Costs grow far more slowly than users", 85, wait=1.0)
        await rec.hover(".panel table", nth=2, dy=30, settle=1.4)
        await rec.scroll_to_text(".panel", "Earn the right to scale", 85, wait=1.2)
        await rec.hover(".pilot-steps", settle=1.5)
        await rec.hover(".guard-grid", settle=1.5)
        await rec.click('nav a[href="#give"]', post=1.4)
        await rec.hover(".hero h1", settle=1.0)
        await rec.wait_until(d + SCENE_PAD, d)

        end_time = rec.elapsed() + TAIL
        print("recording done: %.2fs from scene 0; waiting tail" % rec.elapsed(), flush=True)
        await page.wait_for_timeout(int(TAIL * 1000))
        marks = {
            "video_offset": round(rec.t0 - rec.created, 3),
            "scenes": rec.marks,
            "end": round(end_time, 3),
            "voice_lead": VOICE_LEAD,
            "width": 1920,
            "height": 1080,
        }
        MARKS.write_text(json.dumps(marks, ensure_ascii=False, indent=2), encoding="utf-8")
        # Playwright finalises the video when the page closes; save it before
        # closing the context/browser (after that the artifact target is gone).
        await page.close()
        await video.save_as(str(RAW))
        await ctx.close()
        await browser.close()
    print("Saved", RAW, RAW.stat().st_size, "bytes")
    print("Validity: last voice ends at %.2fs, video planned end %.2fs" % (
        max(m["start"] + m["voice_duration"] + 0.35 for m in marks["scenes"]), marks["video_offset"] + marks["end"]
    ))


if __name__ == "__main__":
    asyncio.run(main())
