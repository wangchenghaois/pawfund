# Demo Video — script, storyboard and rebuild steps

- **File:** [`../media/pawfund_demo.mp4`](../media/pawfund_demo.mp4)
- **Length:** 2:48 (168.6 s) — under the 3-minute limit
- **Format:** 1920×1080, 25 fps, H.264 + AAC, 25.3 MB
- **YouTube link:** https://youtu.be/ZVLceWn9cmw — title "pawfund demo", channel `ylxs w`; oEmbed returns 200 and the thumbnail shows the PawFund app. (`media/pawfund_demo.mp4`, 2:48, is the local master.)
- **Narration:** synthetic voice (edge-tts `en-US-AndrewMultilingualNeural`, +12%), original script below
- **Footage:** real screen capture of the working app at 1920×1080 on `file://`; no mock-ups, no stock footage, no PetFinder.my photos. All demo data is synthetic and labelled in the app.

## Storyboard and timings

| # | Scene | Start | Length | On screen | Narration |
|---|---|---:|---:|---|---|
| 1 | **Small moments, real care days** | 0:00 | 13.8 s | Hero of the working app: headline, Luna card with 79% risk, how-it-works strip, persona snapshot | Every day, pet lovers scroll past rescue pets most likely to be overlooked. PawFund turns that moment into real care days, with two small, explainable models, and zero platform cut on gifts. |
| 2 | **A different ask for every supporter** | 0:14 | 20.9 s | Persona switcher: Daniel, Maya, Uncle Lim, Sofia, Aina; recommendation updates each time; pet grid with risk bands | PawFund is a working static app: no server, no sign up, both models run in the browser. Meet Luna, a senior cat with a seventy nine percent chance of still waiting after a hundred days. Try five synthetic profiles: a new visitor is asked for twenty ringgit, a casual giver ten, a champion fifty. |
| 3 | **The next-ask policy** | 0:35 | 20.5 s | Opens Ciku, starts a Care Moment (virtual cuddle), reaches the ask screen, opens "why this ask?" expected-value table across RM5/10/20/50 | Start a care moment: a virtual cuddle, quiz, shared story or favourite. The next ask policy scores four amounts, five, ten, twenty and fifty ringgit, and suggests the one with the highest expected net: probability of giving, times the amount left after fees. Every number is explained; you choose any amount. |
| 4 | **Sandbox checkout and overflow** | 0:55 | 23.2 s | Checkout: gift RM20 to Ciku, fee top-up toggle, monthly PawPal toggle, pay → receipt showing Ciku RM10 + Mimi RM10 overflow, fee RM1.35, net, care days | Checkout is a clearly labelled sandbox. Choose FPX or card, optionally cover the fee, and optionally make it a monthly PawPal. Give twenty ringgit to Ciku, whose campaign needs just ten. The extra ten overflows to Mimi, the next highest risk pet in the queue. The receipt shows gift, fee, net and care days. PawFund keeps zero. |
| 5 | **Shelter Console with fresh inputs** | 1:18 | 22.4 s | Switches to Shelter 2, types a new senior dog "TestPup" with a health need and description; live score updates to ~91% High priority and suggests an RM225 goal; publishes; donation ledger, simulated payout, CSV export | In the Shelter Console, fresh inputs are scored live. Add a senior dog with a special health need: the same exported model returns a ninety percent high priority score, suggests a care day goal, and puts the pet straight into the queue. Every gift lands in a ledger with fees and net. The shelter can simulate a payout to its verified bank account, and download the ledger as C S V. |
| 6 | **Model Lab and evidence** | 1:44 | 34.5 s | Risk metrics cards, calibration chart, review-capacity table, TF-IDF drivers, next-ask policy off-policy table, simulator: picks Maya, drags the prior slider, picks Aina | The Model Lab shows the evidence. The overlooked risk model is a logistic regression with T F I D F text features, trained on fourteen thousand nine hundred and ninety three real PetFinder.my listings, validated with five fold Group K Fold by rescuer: R O C A U C zero point seven five two, calibration error one point one percent. The next ask policy is trained on a documented synthetic donor log and evaluated with doubly robust off policy estimation: about one ringgit net per moment, thirty seven percent above a fixed ten ringgit ask. |
| 7 | **Who pays and unit economics** | 2:19 | 28.5 s | Money page: flow diagram (donor → gateway → shelter; PetFinder.my as trust partner; PawFund RM0), fee split, RM25.20 per 1,000 MAU cards, scenario and scale tables, pilot steps, guardrails, back to hero | The money page answers who pays. Fees come from each gift or an opt in top up. PawFund takes zero from gifts; hosting is sponsored or covered by an optional shelter Pro tool. Both models run on the device, so inference costs zero. Hosting is about twenty five ringgit a month per thousand active users, against a conservative two hundred ringgit net raised: eight times the cost. Next, an eight week pilot and a randomised A B test. Small moments, real care days. |

Scene lower-thirds are burned in for the first ~5 seconds of each chapter, plus a small persistent tag: `PawFund · sandbox demo · synthetic data · models run in your browser`.

## How the video was produced (reproducible)

```bash
# 1. Narration clips from scripts/demo_script.json (network + edge-tts)
python scripts/make_voice.py
# 2. Playwright records the real app at 1920x1080 and writes scene timings
python scripts/record_demo.py        # -> media/demo_raw.webm + media/demo_marks.json
# 3. ffmpeg mixes narration, burns lower-thirds, fades and encodes
python scripts/assemble_video.py     # -> media/pawfund_demo.mp4
```

Requirements: Python 3.12+, `playwright` with the installed Chrome channel, `edge-tts`, `ffmpeg`/`ffprobe` on `PATH`. The recording script resets `localStorage`, so every run starts from the same synthetic demo state. `make_voice.py` caches clips by file presence; delete `media/voice/<scene>.mp3` to regenerate one. The assembly asserts the result is ≤ 180 seconds.

## Upload checklist

- [x] Video uploaded: https://youtu.be/ZVLceWn9cmw (title "pawfund demo" — optionally rename it to **PawFund — Small moments, real care days | PetFinder.my AI Fur Good 2027** and add the credit/description below; visibility must stay Public or Unlisted)
- [ ] Description/credit: two lines on the project + credit to PetFinder.my + "demo data synthetic, payments sandbox"
- [ ] Paste the URL into the Kaggle Writeup's links line (already in `docs/writeup.md`), the README and the Media Gallery
- [ ] In the Kaggle Media Gallery, add the video embed/link and upload `media/cover.png` plus the 6–8 strongest screenshots from `media/screenshots/`
