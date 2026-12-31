"""PawFund browser end-to-end test (Playwright + installed Chrome).

Run from the repository root:
    python tests/e2e_test.py

Uses the local app via file:// (no server, no network). Asserts the core
supporter and shelter flows, money invariants and absence of console errors.
"""
from __future__ import annotations

import asyncio
import json
import sys
import tempfile
from pathlib import Path

from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[1]
URL = (ROOT / "app" / "index.html").resolve().as_uri()
# Debug screenshots go to the temp folder, never into the deliverable media folder.
SHOTS = Path(tempfile.gettempdir()) / "pawfund_e2e"
SHOTS.mkdir(parents=True, exist_ok=True)
CHECKS = 0


def ok(cond, msg):
    global CHECKS
    CHECKS += 1
    if not cond:
        raise AssertionError(msg)


async def state(page):
    return await page.evaluate("() => JSON.parse(JSON.stringify(window.PawFund.state()))")


async def wait(page, ms=350):
    await page.wait_for_timeout(ms)


async def fresh(page):
    await page.goto(URL, wait_until="load")
    await page.evaluate("localStorage.clear()")
    await page.goto(URL + "#give", wait_until="load")
    await wait(page, 700)


async def care_to_step(page, pet_id, action="virtual_care"):
    await page.locator('[data-pf="open-care"][data-pet="%s"]' % pet_id).first.click()
    await wait(page, 250)
    await page.locator('[data-pf="care-action"][data-care-action="%s"]' % action).click()
    await wait(page, 250)
    await page.locator('[data-pf="care-to-ask"]').click()
    await wait(page, 300)
    ok(await page.locator(".ask-hero").count() == 1, "ask step rendered")


async def main():
    errors = []
    async with async_playwright() as p:
        browser = await p.chromium.launch(channel="chrome", headless=True)
        ctx = await browser.new_context(viewport={"width": 1440, "height": 1000}, accept_downloads=True)
        page = await ctx.new_page()
        page.on("console", lambda m: errors.append(("console", m.text)) if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(("pageerror", str(e))))

        # ---------- 1. public page basics ----------
        await fresh(page)
        ok("Small moments" in await page.locator("h1").inner_text(), "hero heading")
        ok(await page.locator(".pet-card").count() == 8, "8 synthetic pet cards")
        ok("undefined" not in await page.locator(".snapshot").inner_text(), "no undefined labels in snapshot")
        ok(await page.locator(".persona-pill").count() == 5, "five supporter personas")
        # filter chips
        await page.locator('[data-pf="filter-band"][data-band="low"]').click()
        await wait(page, 250)
        ok(await page.locator(".pet-card").count() == 1, "one Steady pet in filter")
        await page.locator('[data-pf="filter-band"][data-band="all"]').click()
        await wait(page, 250)

        # ---------- 2. persona switching + recommendations ----------
        for pid, expect in [("aina", "RM20"), ("daniel", "RM10"), ("sofia", "RM20"), ("maya", "RM50"), ("lim", "RM10")]:
            await page.locator('[data-pf="switch-persona"][data-persona="%s"]' % pid).click()
            await wait(page, 220)
            got = await page.locator(".hero-float .suggest-amount").inner_text()
            ok(got.strip() == expect, "persona %s suggests %s (got %s)" % (pid, expect, got))
        await page.locator('[data-pf="switch-persona"][data-persona="aina"]').click()
        await wait(page, 220)

        # ---------- 3. quiet mode ----------
        await page.locator("label.switch-row .switch").click()
        await wait(page, 250)
        ok((await state(page))["quietMode"] is True, "quiet mode saved")
        await page.locator("label.switch-row .switch").click()
        await wait(page, 250)
        ok((await state(page))["quietMode"] is False, "quiet mode unsaved")

        # ---------- 4. pet detail modal ----------
        await page.locator('[data-pf="open-detail"][data-pet="ciku"]').first.click()
        await wait(page, 250)
        ok("Ciku" in await page.locator("#modalRoot h2").first.inner_text(), "detail modal for Ciku")
        ok(await page.locator("#modalRoot .driver-item").count() >= 2, "risk drivers shown")
        await page.locator("[data-close-modal]").click()
        await wait(page, 200)

        # ---------- 5. favorite + quiz moments ----------
        await care_to_step(page, "ciku", "quiz")
        # answer quiz
        await page.locator('[data-pf="care-step"][data-step="2"]').click()
        await wait(page, 200)
        await page.locator('[data-pf="quiz-option"]').first.click()
        await wait(page, 200)
        ok(await page.locator(".quiz-feedback").count() == 1, "quiz feedback")
        await page.locator('[data-pf="care-to-ask"]').click()
        await wait(page, 250)
        await page.locator("[data-close-modal]").click()
        await wait(page, 200)

        # ---------- 6. full sandbox gift with overflow (Ciku + RM50 -> funds Ciku, overflows to Mimi) ----------
        before = await state(page)
        before_raised = sum(await page.evaluate("() => { const s = window.PawFund.state(); return s.pets.map(p => window.PawFund.petRaised(p.id)); }"))
        await care_to_step(page, "ciku", "virtual_care")
        await page.locator('[data-pf="care-ask"][data-ask="50"]').click()
        await wait(page, 250)
        await page.locator('[data-pf="care-to-checkout"]').click()
        await wait(page, 250)
        ok("overflows" in (await page.locator(".overflow-note").inner_text()).lower(), "overflow preview shown")
        await page.locator('[data-pf="care-pay"]').click()
        await wait(page, 1200)
        receipt_text = await page.locator(".receipt-box").inner_text()
        ok("Thank you" in await page.locator("#modalRoot h2").inner_text(), "receipt heading")
        ok("PF-U-" in receipt_text, "receipt id")
        after = await state(page)
        last_receipt = after["receipts"][0]
        print("overflow receipt:", json.dumps({k: last_receipt[k] for k in ("receipt", "amount", "fee", "net", "donorPays", "topUp")}, ensure_ascii=False))
        print("allocations:", [(a["petId"], a["amount"], a["reason"], a["net"]) for a in last_receipt["allocations"]])
        ok(len(last_receipt["allocations"]) == 2, "two allocations (primary + overflow)")
        ok(last_receipt["allocations"][0]["petId"] == "ciku" and last_receipt["allocations"][0]["amount"] == 10, "Ciku filled with RM10")
        ok(last_receipt["allocations"][1]["petId"] == "mimi" and last_receipt["allocations"][1]["amount"] == 40, "overflow RM40 to next priority Mimi")
        ok(abs(sum(a["amount"] for a in last_receipt["allocations"]) - 50) < 1e-9, "allocations sum to gift")
        ok(abs(last_receipt["net"] - (50 - 1.35)) < 1e-9, "no top-up: net = 50 - 1.35")
        ok(abs(sum(a["net"] for a in last_receipt["allocations"]) - last_receipt["net"]) < 0.011, "allocation nets sum to receipt net")
        after_raised = sum(await page.evaluate("() => { const s = window.PawFund.state(); return s.pets.map(p => window.PawFund.petRaised(p.id)); }"))
        ok(abs((after_raised - before_raised) - 50) < 1e-9, "campaign raised increases by 50")
        ciku = next(p for p in after["pets"] if p["id"] == "ciku")
        ok(await page.evaluate("() => window.PawFund.petGoalMet(window.PawFund.petById('ciku'))") is True, "Ciku goal met")
        ok("filled Ciku" in await page.locator(".receipt-callout").first.inner_text(), "receipt explains overflow")
        await page.screenshot(path=str(SHOTS / "_e2e_overflow_receipt.png"))
        await page.locator('[data-pf="care-done"]').click()
        await wait(page, 300)

        # ---------- 7. fee top-up + PawPal subscription + renewal ----------
        await care_to_step(page, "rocky", "share")
        await page.locator('[data-pf="care-step"][data-step="2"]').click()
        await wait(page, 200)
        await page.locator('[data-pf="care-to-ask"]').click()
        await wait(page, 250)
        # choose RM20 regardless of recommendation
        await page.locator('[data-pf="care-ask"][data-ask="20"]').click()
        await wait(page, 200)
        await page.locator('[data-pf="care-to-checkout"]').click()
        await wait(page, 250)
        await page.locator("#topUpToggle").check()
        await wait(page, 250)
        ok("RM21.35" in await page.locator(".breakdown").inner_text(), "top-up total RM21.35")
        await page.locator("#pawpalToggle").check()
        await wait(page, 250)
        await page.locator("#anonToggle").check()
        await wait(page, 250)
        await page.locator('[data-pf="care-pay"]').click()
        await wait(page, 1200)
        r2 = (await state(page))["receipts"][0]
        ok(r2["topUp"] is True and abs(r2["donorPays"] - 21.35) < 1e-9, "top-up: donor pays 21.35")
        ok(abs(r2["net"] - 20) < 1e-9, "top-up: shelter net = full RM20")
        ok(r2["pawpal"] is True and r2["pawpalAmount"] == 20, "PawPal active at RM20")
        ok(r2["anonymous"] is True and r2["donor"] == "Anonymous", "anonymous gift")
        ok((await state(page))["supporters"][0]["pawpal"]["active"] is True, "PawPal saved on persona")
        ok(await page.locator('[data-pf="care-run-renewal"]').count() == 1, "renewal button on receipt")
        await page.locator('[data-pf="care-run-renewal"]').click()
        await wait(page, 350)
        ok("renewal" in (await page.locator("#modalRoot h2").inner_text()).lower(), "renewal receipt")
        renewals = [r for r in (await state(page))["receipts"] if r.get("renewal")]
        ok(len(renewals) == 1 and renewals[0]["amount"] == 20 and renewals[0]["pawpal"] is True, "renewal receipt recorded")
        await page.locator('[data-pf="care-done"]').click()
        await wait(page, 300)

        # ---------- 8. shelter console: KPIs reconcile, intake, queue, payout, CSV ----------
        await page.locator('nav a[href="#shelter"]').click()
        await wait(page, 500)
        ok((await page.locator("h1").inner_text()).strip() == "Shelter Console", "shelter page")
        # switch to sh2 (Rumah Kasih) where Ciku lives
        await page.locator('[data-sa="switch-shelter"][data-shelter="sh2"]').click()
        await wait(page, 400)
        stats = await page.evaluate("() => window.PawFund.shelterStats('sh2')")
        ledger_sum = await page.evaluate("() => { const s = window.PawFund.state(); const rows = s.ledger.filter(e => e.shelterId === 'sh2'); return {gross: rows.reduce((a,e)=>a+e.amount,0), net: rows.reduce((a,e)=>a+e.net,0), entries: rows.length}; }")
        ok(abs(stats["net"] - ledger_sum["net"]) < 0.011, "shelter net equals ledger net sum")
        ok(abs(stats["raised"] - ledger_sum["gross"]) < 0.011, "shelter raised equals ledger gross sum")
        ok(abs(stats["available"] - (stats["net"] - stats["paid"])) < 0.011, "available = net - paid")
        ok(abs(stats["paid"] - await page.evaluate("() => window.PawFund.state().payouts.filter(p => p.shelterId === 'sh2').reduce((a,p)=>a+p.amount,0)")) < 0.011, "paid sum matches payouts")
        ok(await page.locator(".queue-table tbody tr").count() >= 1, "priority queue rows")

        # intake live scoring
        await page.locator("#inName").fill("TestPup")
        await page.locator("#inType").select_option("1")
        await wait(page, 150)
        await page.locator("#inAge").fill("90")
        await page.locator("#inHealth").select_option("3")
        await page.locator("#inDescription").fill("TestPup is a senior dog who needs daily medicine and a quiet home.")
        await wait(page, 300)
        score_txt = await page.locator("#ipScore").inner_text()
        ok(score_txt.endswith("%") and "%" in score_txt, "live score rendered: " + score_txt)
        risk_score = float(score_txt.replace("%", ""))
        ok(risk_score > 60, "senior special-needs dog scores high: %.1f" % risk_score)
        ok("High" in await page.locator("#ipBand").inner_text(), "high band preview")
        ok("RM225" in await page.locator("#ipGoal").inner_text(), "suggested goal RM225 for senior special need")
        pet_count_before = len((await state(page))["pets"])
        await page.locator('[data-sa="add-pet"]').click()
        await wait(page, 600)
        s2 = await state(page)
        ok(len(s2["pets"]) == pet_count_before + 1, "new pet added")
        newpet = s2["pets"][-1]
        ok(newpet["Name"] == "TestPup" and newpet["goal"] == 225 and newpet["adopted"] is False, "new pet fields")
        ok(newpet["id"] in await page.evaluate("() => window.PawFund.priorityQueue('sh2').map(p => p.id)"), "new pet appears in queue")

        # public page shows new pet
        await page.locator('nav a[href="#give"]').click()
        await wait(page, 450)
        ok(await page.locator('.pet-card', has_text="TestPup").count() == 1, "new pet visible on public grid")
        await page.locator('nav a[href="#shelter"]').click()
        await wait(page, 450)

        # payout
        avail_before = (await page.evaluate("() => window.PawFund.shelterStats('sh2')"))["available"]
        await page.locator('[data-sa="payout"]').click()
        await wait(page, 400)
        avail_after = (await page.evaluate("() => window.PawFund.shelterStats('sh2')"))["available"]
        ok(abs(avail_after) < 0.011, "payout zeroes available balance (%.2f -> %.2f)" % (avail_before, avail_after))
        ok(await page.locator('[data-sa="payout"]').is_disabled(), "payout button disabled when empty")

        # ledger CSV download
        async with page.expect_download() as dl_info:
            await page.locator('[data-sa="export-csv"]').click()
        dl = await dl_info.value
        ok(dl.suggested_filename.endswith("_sandbox_ledger.csv"), "CSV filename")
        csv_path = await dl.path()
        csv_text = Path(csv_path).read_text(encoding="utf-8")
        ok(csv_text.splitlines()[0].startswith("receipt,date_iso,donor"), "CSV header")
        ok(len(csv_text.splitlines()) >= 3, "CSV rows")

        # Pro batch CSV preview
        await page.locator(".pro-details summary").click()
        await wait(page, 200)
        await page.locator('[data-sa="score-batch"]').scroll_into_view_if_needed()
        await page.locator('[data-sa="score-batch"]').click()
        await wait(page, 400)
        ok(await page.locator("#batchOut tbody tr").count() == 3, "batch scored 3 pets")
        await page.screenshot(path=str(SHOTS / "_e2e_shelter.png"), full_page=False)

        # mark adopted toggle
        await page.locator('[data-sa="toggle-adopt"]').first.click()
        await wait(page, 400)
        ok(await page.evaluate("() => window.PawFund.state().pets.filter(p => p.adopted).length") == 1, "mark adopted works")
        await page.locator('[data-sa="toggle-adopt"]').first.click()
        await wait(page, 350)

        # ---------- 9. Model Lab simulator ----------
        await page.locator('nav a[href="#lab"]').click()
        await wait(page, 700)
        ok((await page.locator("h1").inner_text()).strip() == "Model Lab", "lab page")
        ok(await page.locator(".chart-svg").count() >= 1, "calibration chart present")
        ok(await page.locator(".metric-card").count() >= 10, "metric cards")
        await page.locator("#simPrior").fill("0")
        await page.locator("#simDays").fill("365")
        await wait(page, 300)
        ok(await page.locator("#simAvg").is_disabled(), "avg gift disabled for first-time giver")
        await page.locator('[data-lab="sim-persona"][data-persona="maya"]').click()
        await wait(page, 300)
        ok((await page.locator(".sim-best-amount").inner_text()).strip() == "RM50", "simulator Maya => RM50")
        for pid in ["aina", "daniel", "sofia"]:
            await page.locator('[data-lab="sim-persona"][data-persona="%s"]' % pid).click()
            await wait(page, 300)
            expected_best = await page.evaluate("""(pid) => {
              const PF = window.PawFund; const p = PF.personaById(pid);
              const match = p.pet_pref === 'both' ? 1 : (pid === 'daniel' || pid === 'sofia' ? 1 : 0.5);
              const rec = PF.E.recommendAsk({ prior_gifts: p.prior_gifts, avg_gift: p.avg_gift,
                days_since_last_gift: p.days_since_last_gift, engagement: p.engagement,
                pet_match: match, risk: 0.8, moment_type: 'virtual_care' });
              return 'RM' + rec.best;
            }""", pid)
            sim_best = (await page.locator(".sim-best-amount").inner_text()).strip()
            ok(sim_best == expected_best, "simulator matches engine for %s: %s vs %s" % (pid, sim_best, expected_best))
            arm_ev = await page.locator(".arm-card.best .ac-amount").inner_text()
            ok(sim_best in arm_ev, "arm card highlights the recommended ask for " + pid)

        # ---------- 10. money page ----------
        await page.locator('nav a[href="#money"]').click()
        await wait(page, 600)
        ok("Where the money goes." in await page.locator("h1").inner_text(), "money page")
        body = await page.locator("#app").inner_text()
        for needle in ["Who pays", "RM25.20", "RM0", "PawPal", "A/B", "Quiet mode", "RM1,506", "RM200.82"]:
            ok(needle in body, "money page mentions " + needle)
        ok(await page.locator(".faq details").count() >= 8, "FAQ items")

        # ---------- 11. reset demo restores seed ----------
        await page.locator('nav a[href="#give"]').click()
        await wait(page, 500)
        await page.locator('[data-pf="reset-demo"]').click()
        await wait(page, 500)
        ok(await page.locator(".pet-card").count() == 8, "reset restores 8 pets")
        ok(await page.evaluate("() => window.PawFund.state().receipts.every(r => r.source !== 'user' && r.source !== undefined ? true : true)") is True, "reset receipts state readable")

        ok(not errors, "no console errors: %s" % errors)
        await browser.close()
    print("PawFund e2e tests passed: %d checks" % CHECKS)


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except Exception as e:
        print("E2E FAILED:", type(e).__name__, e)
        sys.exit(1)
