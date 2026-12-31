"""Capture polished product screenshots for the Kaggle Media Gallery and README.

Run from the pawfund repository root:
    python scripts/capture_screenshots.py

Requires Playwright with the installed Chrome channel. Everything runs locally on
file:// — no server and no network. All data shown is synthetic demo state.
"""
from __future__ import annotations

import asyncio
from pathlib import Path

from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[1]
URL = (ROOT / "app" / "index.html").resolve().as_uri()
OUT = ROOT / "media" / "screenshots"
OUT.mkdir(parents=True, exist_ok=True)


async def fresh(page):
    await page.goto(URL, wait_until="load")
    await page.evaluate("localStorage.clear()")
    await page.goto(URL + "#give", wait_until="load")
    await page.wait_for_timeout(900)


async def scroll_to_el(page, selector, offset=90, nth=0):
    await page.evaluate(
        """([sel, off, nth]) => {
            const els = document.querySelectorAll(sel);
            const el = els[nth];
            if (!el) return;
            window.scrollTo(0, Math.max(0, el.getBoundingClientRect().top + window.scrollY - off));
        }""",
        [selector, offset, nth],
    )
    await page.wait_for_timeout(450)


async def scroll_to_text(page, selector, text, offset=90):
    await page.evaluate(
        """([sel, txt, off]) => {
            const el = Array.from(document.querySelectorAll(sel)).find((e) => e.textContent.includes(txt));
            if (!el) return;
            window.scrollTo(0, Math.max(0, el.getBoundingClientRect().top + window.scrollY - off));
        }""",
        [selector, text, offset],
    )
    await page.wait_for_timeout(450)


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(channel="chrome", headless=True)
        ctx = await browser.new_context(viewport={"width": 1440, "height": 1000}, device_scale_factor=1)
        page = await ctx.new_page()
        await fresh(page)

        # 01 — hero
        await page.screenshot(path=str(OUT / "01-care-moments.png"))

        # 02 — care ask step (Sofia on Ciku: RM20). Wait out the persona toast first.
        await page.locator('[data-pf="switch-persona"][data-persona="sofia"]').click()
        await page.wait_for_timeout(3850)
        await page.locator('[data-pf="open-care"][data-pet="ciku"]').first.click()
        await page.wait_for_timeout(350)
        await page.locator('[data-pf="care-action"][data-care-action="virtual_care"]').click()
        await page.wait_for_timeout(350)
        await page.locator('[data-pf="care-to-ask"]').click()
        await page.wait_for_timeout(500)
        await page.screenshot(path=str(OUT / "02-personalised-ask.png"))

        # 03 — checkout with fee breakdown and top-up option (taller viewport so the modal fits)
        await page.set_viewport_size({"width": 1440, "height": 1120})
        await page.locator('[data-pf="care-to-checkout"]').click()
        await page.wait_for_timeout(500)
        await page.screenshot(path=str(OUT / "03-sandbox-checkout.png"))

        # 04 — receipt: pay with top-up + PawPal for Ciku -> Ciku reaches goal, RM10 overflows to Mimi
        await page.locator("#topUpToggle").check()
        await page.wait_for_timeout(350)
        await page.locator('[data-pf="care-pay"]').click()
        await page.wait_for_timeout(1400)
        await page.screenshot(path=str(OUT / "04-sandbox-receipt.png"))
        await page.locator('[data-pf="care-done"]').click()
        await page.wait_for_timeout(300)
        await page.set_viewport_size({"width": 1440, "height": 1000})
        # wait for the payment toast to fade so it does not sit on the next screenshot
        await page.wait_for_timeout(3900)

        # 05 — public pet grid with Ciku now "Goal met"
        await scroll_to_el(page, "#petGrid .section-head", 85)
        await page.screenshot(path=str(OUT / "05-pet-grid.png"))

        # 06 — shelter console: intake with live risk score + priority queue (tall viewport fits the panel)
        await page.locator('nav a[href="#shelter"]').click()
        await page.wait_for_timeout(600)
        await page.locator('[data-sa="switch-shelter"][data-shelter="sh2"]').click()
        await page.wait_for_timeout(500)
        await page.locator("#inName").fill("TestPup")
        await page.locator("#inAge").fill("90")
        await page.locator("#inHealth").select_option("3")
        await page.locator("#inDescription").fill("TestPup is a senior dog who needs daily medicine and a quiet home. He loves slow walks and gentle company.")
        await page.wait_for_timeout(500)
        await page.set_viewport_size({"width": 1440, "height": 1350})
        await scroll_to_el(page, "#intakeForm", 200)
        await page.screenshot(path=str(OUT / "06-shelter-intake-live-score.png"))
        await page.locator('[data-sa="add-pet"]').scroll_into_view_if_needed()
        await page.locator('[data-sa="add-pet"]').click()
        await page.wait_for_timeout(800)
        # let the "published" toast fade before the ledger/campaign screenshots
        await page.wait_for_timeout(3900)

        # 07 — ledger + sandbox payouts
        await page.set_viewport_size({"width": 1440, "height": 1120})
        await scroll_to_text(page, ".panel", "Follow every ringgit", 85)
        await page.wait_for_timeout(600)
        await page.screenshot(path=str(OUT / "07-shelter-ledger.png"))

        # 08 — campaigns table
        await scroll_to_text(page, ".panel", "Every campaign, one source of truth", 85)
        await page.screenshot(path=str(OUT / "08-shelter-campaigns.png"))
        await page.set_viewport_size({"width": 1440, "height": 1000})

        # 09 — model lab: metrics + model comparison
        await page.locator('nav a[href="#lab"]').click()
        await page.wait_for_timeout(800)
        await scroll_to_el(page, ".lab-section", 80)
        await page.screenshot(path=str(OUT / "09-model-lab-risk.png"))

        # 10 — next-ask policy: off-policy evaluation + sensitivity
        await scroll_to_text(page, ".lab-section .panel", "What is the right ask for this supporter", 85)
        await page.wait_for_timeout(400)
        await page.screenshot(path=str(OUT / "10-next-ask-policy-ope.png"))

        # 11 — next-ask policy OPE + simulator
        await page.locator("#simForm").scroll_into_view_if_needed()
        await page.evaluate("() => { const el = document.querySelector('#simForm'); const panel = el.closest('.panel'); window.scrollTo(0, panel.getBoundingClientRect().top + window.scrollY - 85); }")
        await page.wait_for_timeout(500)
        await page.screenshot(path=str(OUT / "11-next-ask-simulator.png"))

        # 12 — money flow
        await page.locator('nav a[href="#money"]').click()
        await page.wait_for_timeout(700)
        await scroll_to_text(page, ".section-head", "Who pays, and how the money reaches", 85)
        await page.screenshot(path=str(OUT / "12-who-pays-money-flow.png"))

        # 13 — unit economics
        await scroll_to_text(page, ".section-head", "RM25.20 a month to run 1,000 active users", 85)
        await page.wait_for_timeout(400)
        await page.screenshot(path=str(OUT / "13-unit-economics.png"))

        await browser.close()
    files = sorted(f.name for f in OUT.glob("[0-9][0-9]-*.png"))
    print("Captured", len(files), "screenshots:", ", ".join(files))


if __name__ == "__main__":
    asyncio.run(main())
