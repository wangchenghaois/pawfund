"""Build the 1600x900 PawFund cover image (media/cover.png) with real app artwork.

Run from the pawfund repository root:
    python scripts/build_cover.py
"""
from __future__ import annotations

import asyncio
import json
from pathlib import Path

from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[1]
APP_URL = (ROOT / "app" / "index.html").resolve().as_uri()
HTML_PATH = ROOT / "media" / "cover.html"
OUT = ROOT / "media" / "cover.png"

TEMPLATE = """<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>PawFund cover</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  :root {
    --ink:#17332D; --ink-soft:#4A615A; --teal:#1F6F5C; --coral:#EF6C4D; --gold:#E3A33A;
    --cream:#F7F3EA; --paper:#FFFDF8; --line:rgba(23,51,45,.12);
    --serif:"Iowan Old Style","Palatino Linotype","Book Antiqua",Georgia,serif;
    --ui:"Avenir Next","Segoe UI","Inter",system-ui,sans-serif;
  }
  html, body { width:1600px; height:900px; overflow:hidden; }
  body {
    font-family:var(--ui); color:var(--ink); position:relative;
    background:
      radial-gradient(900px 560px at 96% -8%, rgba(239,108,77,.18), transparent 62%),
      radial-gradient(820px 560px at 0% 100%, rgba(143,185,168,.28), transparent 60%),
      var(--cream);
  }
  .grain { position:absolute; inset:0; opacity:.35;
    background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='140' height='140'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)' opacity='.14'/></svg>");
    pointer-events:none; mix-blend-mode:multiply; }
  .wrap { position:relative; padding:46px 70px 0; height:100%; display:flex; flex-direction:column; }
  .top { display:flex; align-items:center; justify-content:space-between; }
  .brand { display:flex; align-items:center; gap:13px; }
  .mark { width:46px; height:46px; border-radius:14px; background:var(--ink); display:flex; align-items:center; justify-content:center; }
  .brand b { font-family:var(--serif); font-size:29px; letter-spacing:-.01em; display:block; line-height:1; }
  .brand small { display:block; font-size:10.5px; letter-spacing:.17em; font-weight:800; color:var(--ink-soft); margin-top:5px; }
  .pill { display:inline-flex; align-items:center; gap:8px; padding:9px 16px; border-radius:999px; border:1px solid var(--line); background:rgba(255,253,248,.72); font-size:13px; font-weight:700; color:var(--ink-soft); }
  .pill i { width:8px; height:8px; border-radius:50%; background:var(--coral); display:block; }
  .main { flex:1; display:grid; grid-template-columns: 1.02fr .98fr; gap:36px; align-items:center; padding-top:6px; }
  .kicker { display:flex; align-items:center; gap:10px; font-size:12.5px; letter-spacing:.16em; font-weight:800; color:var(--teal); text-transform:uppercase; }
  .kicker:before { content:""; width:28px; height:2px; background:currentColor; display:block; }
  h1 { font-family:var(--serif); font-weight:600; font-size:88px; line-height:.98; letter-spacing:-.025em; margin-top:18px; }
  h1 em { display:block; color:var(--coral); font-weight:500; font-style:italic; }
  .sub { font-size:20.5px; line-height:1.45; color:var(--ink-soft); margin-top:20px; max-width:640px; }
  .sub strong { color:var(--ink); }
  .stats { display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-top:26px; max-width:680px; }
  .stat { background:rgba(255,253,248,.82); border:1px solid var(--line); border-radius:16px; padding:13px 16px 12px; display:flex; align-items:baseline; gap:12px; box-shadow:0 6px 18px rgba(23,51,45,.04); }
  .stat b { font-family:var(--serif); font-size:29px; letter-spacing:-.02em; white-space:nowrap; }
  .stat span { font-size:12.5px; line-height:1.3; color:var(--ink-soft); font-weight:600; }
  .credit { margin-top:18px; font-size:12px; color:var(--ink-soft); line-height:1.45; max-width:660px; }
  /* right collage */
  .stage { position:relative; height:640px; }
  .art-card { position:absolute; border-radius:30px; overflow:hidden; background:var(--paper); box-shadow:0 24px 60px rgba(12,28,24,.16); border:1px solid rgba(23,51,45,.08); }
  .art-card .pet-art-svg, .art-card .pet-art-svg svg { width:100%; height:100%; display:block; }
  .art-main { width:372px; height:440px; right:64px; top:44px; transform:rotate(2.4deg); }
  .art-ciku { width:196px; height:214px; left:0; top:0; transform:rotate(-5deg); }
  .art-rocky { width:206px; height:206px; left:16px; bottom:16px; transform:rotate(3.4deg); }
  .tag-card { position:absolute; background:var(--paper); border:1px solid var(--line); border-radius:16px; padding:11px 14px; box-shadow:0 12px 30px rgba(23,51,45,.14); }
  .tag-card b { display:block; font-size:13.5px; }
  .tag-card small { display:block; font-size:11.5px; color:var(--ink-soft); margin-top:2px; }
  .tag-luna { right:8px; top:-2px; }
  .tag-ciku { left:4px; top:222px; transform:rotate(-1.5deg); }
  .tag-goal { left:4px; top:304px; right:auto; bottom:auto; max-width:224px; border-left:4px solid var(--gold); transform:rotate(-1deg); }
  .ask { position:absolute; right:22px; bottom:6px; width:340px; background:var(--ink); color:#F6F1E6; border-radius:20px; padding:17px 20px 16px; box-shadow:0 20px 46px rgba(12,28,24,.3); }
  .ask small { display:block; font-size:10.5px; letter-spacing:.14em; font-weight:800; color:#BFD4CC; text-transform:uppercase; }
  .ask .row { display:flex; align-items:center; justify-content:space-between; margin-top:6px; }
  .ask .amt { font-family:var(--serif); font-size:44px; line-height:1; color:#F6C56B; }
  .ask .note { font-size:11.5px; line-height:1.35; color:#D9E4DF; text-align:right; max-width:174px; }
  .footer { display:flex; justify-content:space-between; align-items:center; padding:14px 0 18px; border-top:1px solid var(--line); font-size:12.5px; color:var(--ink-soft); font-weight:600; }
  .footer b { color:var(--ink); }
  .dot { margin:0 7px; opacity:.5; }
</style></head>
<body>
<div class="grain"></div>
<div class="wrap">
  <div class="top">
    <div class="brand">
      <div class="mark"><svg width="27" height="27" viewBox="0 0 24 24" fill="none"><ellipse cx="12" cy="15.4" rx="5.4" ry="4.2" fill="#F6C56B"/><circle cx="5.3" cy="10.4" r="2.25" fill="#F6C56B"/><circle cx="9.3" cy="6.9" r="2.25" fill="#F6C56B"/><circle cx="14.7" cy="6.9" r="2.25" fill="#F6C56B"/><circle cx="18.7" cy="10.4" r="2.25" fill="#F6C56B"/></svg></div>
      <div><b>PawFund</b><small>PETFINDER.MY · AI FUR GOOD 2027</small></div>
    </div>
    <div class="pill"><i></i> Working sandbox demo · runs offline in your browser</div>
  </div>
  <div class="main">
    <div>
      <div class="kicker">Digital fundraising · data science for good</div>
      <h1>Small moments.<em>Real care days.</em></h1>
      <p class="sub">PawFund turns everyday pet-lover moments into <strong>small, verified gifts</strong> for the rescue pets an ML model says are most likely to be overlooked — and asks each supporter for the amount that fits them.</p>
      <div class="stats">
        <div class="stat"><b>0.752</b><span>ROC-AUC · overlooked-risk model<br>real PetFinder.my starter data</span></div>
        <div class="stat"><b>+37%</b><span>net per moment vs fixed RM10<br>next-ask policy · synthetic donor log</span></div>
        <div class="stat"><b>RM25.20</b><span>hosting + inference / month<br>per 1,000 active users · RM0 inference</span></div>
        <div class="stat"><b>RM0</b><span>platform cut on gifts<br>optional fee top-up · verified payouts</span></div>
      </div>
      <div class="credit">Credit: PetFinder.my Adoption Prediction starter data, used under competition terms; no live scraping and no raw rows or photos redistributed. Pets, supporters, gifts, payouts and donor log are synthetic and labelled in the app. Code MIT · docs CC BY 4.0.</div>
    </div>
    <div class="stage">
      <div class="art-card art-main">__LUNA__</div>
      <div class="art-card art-ciku">__CIKU__</div>
      <div class="art-card art-rocky">__ROCKY__</div>
      <div class="tag-card tag-luna"><b>Luna · Day 118 waiting</b><small>High priority · 79% risk of a long stay</small></div>
      <div class="tag-card tag-ciku"><b>Ciku · Goal met</b><small>New gifts overflow to Mimi</small></div>
      <div class="tag-card tag-goal"><b>RM0 platform fee</b><small>Shelters receive the net after payment fees</small></div>
      <div class="ask">
        <small>Suggested ask for this supporter</small>
        <div class="row"><div class="amt">RM20</div><div class="note">P(give) 9.7% · expected net RM1.82 per moment. Any amount is fine.</div></div>
      </div>
    </div>
  </div>
  <div class="footer">
    <div><b>Working app</b> (Care Moments · Shelter Console · Model Lab · Money flow) + executed public Kaggle notebook</div>
    <div>Sandbox payments<span class="dot">·</span>No card data stored<span class="dot">·</span>Open source</div>
  </div>
</div>
</body></html>
"""


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(channel="chrome", headless=True)
        page = await browser.new_page(viewport={"width": 1600, "height": 900}, device_scale_factor=1)
        await page.goto(APP_URL, wait_until="load")
        await page.wait_for_timeout(600)
        art = await page.evaluate("() => ({luna: PawFund.petArt(PawFund.petById('luna')), ciku: PawFund.petArt(PawFund.petById('ciku')), rocky: PawFund.petArt(PawFund.petById('rocky'))})")
        html = TEMPLATE.replace("__LUNA__", art["luna"]).replace("__CIKU__", art["ciku"]).replace("__ROCKY__", art["rocky"])
        HTML_PATH.write_text(html, encoding="utf-8")
        await page.goto(HTML_PATH.as_uri(), wait_until="load")
        await page.wait_for_timeout(500)
        await page.screenshot(path=str(OUT))
        await browser.close()
    print("Wrote", OUT, OUT.stat().st_size, "bytes")


if __name__ == "__main__":
    asyncio.run(main())
