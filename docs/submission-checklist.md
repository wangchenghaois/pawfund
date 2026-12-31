# Submission Checklist — from this folder to a Kaggle entry

**Status: SUBMITTED on 2026-12-31.** Kaggle shows **“Submitted! You can make changes until the deadline (Mar 1, 2027 at 7:59 AM GMT+8).”** The entry remains editable and resubmittable until the final deadline.

## Submission record (2026-12-31)

| Item | Value |
|---|---|
| Kaggle Writeup | **Submitted** — `PawFund — Small moments, real care days` (Main Track) |
| Writeup URL | https://www.kaggle.com/competitions/petfinder-ai-fur-good/writeups/new-writeup-1798704043732 |
| Word count | **1,435** on Kaggle's counter (limit 1,500; 1,456 local whitespace tokens) |
| Public notebook | https://www.kaggle.com/code/ylxs413/pawfund-small-moments-real-care-days (v2, public, 5m37s, 0 errors) |
| Live app | https://wangchenghaois.github.io/pawfund/ |
| Public GitHub repo | https://github.com/wangchenghaois/pawfund |
| Demo video | https://youtu.be/ZVLceWn9cmw (2:48, YouTube) |
| Media gallery | Card image + 8 titled screenshots (`01-care-moments`, `02-personalised-ask`, `04-sandbox-receipt`, `06-shelter-intake-live-score`, `07-shelter-ledger`, `09-model-lab-risk`, `10-next-ask-policy-ope`, `13-unit-economics`) + demo video |
| Project links | Live app, GitHub repo, Kaggle notebook (all three inserted and persisted) |
| License | Code MIT; docs/writeup CC BY 4.0 |
| Pre-submit checks | `node tests/parity_test.js` 1,711 checks; `python tests/e2e_test.py` 84 checks |

## Key dates (check the competition page for any change)

| Milestone | UTC | Malaysia (UTC+8) |
|---|---|---|
| Start | 2026-12-15 | 2026-12-15 |
| **Entry & team merge deadline** | **2027-02-21 23:59** | **2027-02-22 07:59** |
| **Final submission deadline** | **2027-02-28 23:59** | **2027-03-01 07:59** |
| Winners announced (approx.) | 2027-04-30 | 2027-04-30 |

Recommended internal deadline: **2027-02-14**, leaving two weeks for link/embed/word-count problems.

## 0. Pre-flight checks (5 minutes)

- [ ] `node tests/parity_test.js` → `PawFund parity tests passed: 1711 checks`
- [ ] `python tests/e2e_test.py` → `PawFund e2e tests passed: 84 checks` (needs `playwright` + Chrome)
- [ ] Open `app/index.html` in a browser; click through **Give → shelter → lab → money**; press **Reset demo**
- [ ] Confirm `data/raw/` is **not** tracked by git (`.gitignore` excludes it) and no credentials/secrets are in the repo
- [ ] Confirm `media/pawfund_demo.mp4` is 168.6 s (≤ 3:00) and plays with sound
- [x] Re-count words in `docs/writeup.md`: must be **≤ 1,500**. Current count: **1,435 on Kaggle's counter** (**1,456** local whitespace tokens), including headings and the links line.

## 1. Publish the GitHub repository

The `pawfund/` folder is already a self-contained git repository with an initial commit on `main`. Do this **inside `pawfund/`** — do not commit the unrelated parent working tree.

```powershell
cd pawfund
git status --short          # should be clean
git log --oneline -1        # PawFund: small moments, real care days ...
```

Then create an **empty public** repo on GitHub (e.g. `pawfund`) and push:

```powershell
git remote add origin https://github.com/<your-username>/pawfund.git
git push -u origin main
```

The commit author is taken from your local git config (`王成浩 <2941772117@qq.com>`). If you want a different public identity on GitHub, run `git commit --amend --reset-author --no-edit` inside `pawfund/` before pushing (GitHub will still link the commit to the matching account).

The repo has 60 tracked files; `data/raw/` (the ~7 MB starter CSVs), `media/voice/`, `media/cover.html`, `media/_demo_titles.ass` and `media/demo_raw.webm` are git-ignored. The 25 MB demo video is committed directly so the repo link alone is enough for judges.

- [x] Repository is **public**
- [x] About box: description + live link; topics `kaggle`, `petfinder`, `machine-learning`, `fundraising`
- [x] **Licence:** code MIT (`LICENSE`), docs CC BY 4.0 (`NOTICE.md`) — required for winners, good practice now
- [x] Check the repo file list on GitHub: `app/`, `notebook/pawfund.ipynb`, `artifacts/`, `docs/`, `tests/`, `media/`, `scripts/`, `README.md`, `LICENSE`, `NOTICE.md` — **no `data/raw/`**
- [x] Copy the repo URL into `[GITHUB_URL]` in `docs/writeup.md`, `README.md` and this file

## 2. Deploy the live app

The app is the `app/` folder and needs no build. Pick one:

**Option A — Netlify (fastest):** go to https://app.netlify.com/drop and drag the `pawfund/app` folder onto the drop zone. Done — you get a public HTTPS URL. To connect GitHub instead, "Add new site → Import an existing project" → choose the repo → `netlify.toml` already sets `publish = "app"`.

**Option B — Vercel:** import the GitHub repo at https://vercel.com/new — `vercel.json` sets `outputDirectory: "app"`, no build command.

**Option C — GitHub Pages:** `npx gh-pages -d app` from `pawfund/` (pushes the app to the `gh-pages` branch), or copy `app/` to a `docs/` folder if you prefer Pages from `main`.

**Option D — Cloudflare Pages:** connect the repo, build command empty, output directory `app`.

After deploying:

- [x] Open the live URL in a private/incognito window (no local state): hero loads, 8 pets, model runs
- [x] Smoke-tested the **live** URL in a fresh headless Chrome context: loads with 0 console errors, pets (`Ciku`, `Mimi`) render, Care Moments / Shelter Console / Model Lab tabs open. Full 84-check E2E runs against `file://` (`tests/e2e_test.py`).
- [ ] Check the URL works on a phone (optional but recommended — layout is responsive)
- [x] Put the URL in `[LIVE_DEMO_URL]` in the writeup, README, cover/links

## 3. Upload the demo video

- [x] Upload `media/pawfund_demo.mp4` to YouTube (title e.g. **PawFund — Small moments, real care days | PetFinder.my AI Fur Good 2027**; description: 2–3 lines + credit to PetFinder.my + "demo data synthetic, payments sandbox, models run in the browser")
- [x] Visibility **Public** or **Unlisted**; wait for HD (1080p) processing
- [x] Confirm audio plays and length shows **2:48**
- [x] Copy the video URL into `[VIDEO_URL]` in the writeup, README and demo script doc

## 4. Publish the Kaggle notebook

The executed notebook is `notebook/pawfund.ipynb` (33 cells, 0 errors, 4 figures). Attach the competition data and **Run All** once on Kaggle so the version attached to the writeup is reproducible on Kaggle's own environment.

1. Sign in to Kaggle with the account you registered for the competition (the local Kaggle OAuth credentials belong to that account — do not share or commit them).
2. Open the competition page: https://www.kaggle.com/competitions/petfinder-ai-fur-good — accept the competition rules if you have not already.
3. **Code → New Notebook**. In the notebook editor: **File → Import Notebook** → upload `pawfund/notebook/pawfund.ipynb` (or create a blank notebook and use **File → Import**).
4. **Add Input** (right sidebar) → search the competition → attach the competition dataset (`petfinder-ai-fur-good` / the Adoption Prediction starter data). The notebook auto-discovers `train.csv` under `/kaggle/input` by its columns; no path edits are needed.
5. Settings: **Internet Off** is fine (no network is used), CPU is fine (no GPU), accelerator None, persistence off. Run **Run All** — expect 0 errors; outputs go to `/kaggle/working/` (artifacts, figures, CSVs).
6. Rename the notebook clearly, e.g. **PawFund — small moments, real care days (notebook)**.
7. **Save Version → Save & Run All (Commit)**; wait for "Complete".
8. In the notebook viewer set visibility **Public** (share icon → Public) and copy its URL. Confirm the output does not expose raw listings (it shows aggregate tables and synthetic parity vectors only).
- [x] Notebook is public, 0 errors, competition data attached
- [x] Copy URL into `[KAGGLE_NOTEBOOK_URL]`

Optional: also upload `notebook/pawfund.ipynb` as a **Kaggle Dataset** or attach it to the writeup via the notebook link. Do not upload the raw `train.csv` as a public dataset.

## 5. Publish the Kaggle Writeup and Media Gallery

1. On the competition page choose **Submit / New Writeup** (button labels vary; it is the Writeup submission flow for this hackathon).
2. **Title:** `PawFund — Small moments, real care days`
   **Subtitle:** `A working, near-zero-cost fundraising layer that turns everyday pet-lover moments into small, verified gifts for the rescue pets most likely to be overlooked.`
3. **Body:** paste `docs/writeup.md` *after* replacing the three placeholders `[LIVE_DEMO_URL]`, `[GITHUB_URL]`, `[VIDEO_URL]`. Keep the links line at the top. The word counter on Kaggle must show **≤ 1,500**; if it reads higher than 1,500, trim the "Validation" section parentheticals (do not cut the money answer, the notebook validation or the cost-vs-funds table).
4. **Media Gallery:**
   - Cover: `media/cover.png` (1600×900)
   - Video: `[VIDEO_URL]` (and/or upload `media/pawfund_demo.mp4` if the gallery accepts direct upload)
   - Screenshots (recommended order, all labelled "synthetic demo data"):
     1. `01-care-moments.png`
     2. `02-personalised-ask.png`
     3. `03-sandbox-checkout.png`
     4. `04-sandbox-receipt.png`
     5. `06-shelter-intake-live-score.png`
     6. `07-shelter-ledger.png`
     7. `09-model-lab-risk.png`
     8. `12-who-pays-money-flow.png`
     9. `13-unit-economics.png`
5. **Attach/link:** public notebook (`[KAGGLE_NOTEBOOK_URL]`), live project (`[LIVE_DEMO_URL]`), GitHub repo (`[GITHUB_URL]`), video (`[VIDEO_URL]`).
6. **Team:** if competing with teammates, invite them and both accept **before 2027-02-21 23:59 UTC** (after that, teams cannot be merged/joined). Solo is fine — just do not join another team after the deadline.
7. **Licence for winners:** keep the repo MIT and docs CC BY 4.0; ensure you own the rights to everything (all art is original inline SVG; TTS voice is synthetic; no third-party photos/music).
8. **Submit** the writeup, then reload the competition page and confirm the entry appears as submitted. Take a screenshot of the confirmation page with the timestamp.
- [x] Submission status shows **Submitted** (not Draft)
- [x] Links in the writeup open in a private window
- [x] Word count ≤ 1,500
- [x] Media gallery shows cover + video + screenshots

## 6. After submitting (until the deadline)

- Re-open the live URL and the public notebook from the writeup links a few days later — free hosts can sleep or change URLs.
- If you edit any model or payment code: rerun `parity_test.js` and `e2e_test.py`, re-export `app/js/models.js`, redeploy, and re-check the live flow. The notebook and app must quote the same numbers (the current numbers come from the same run).
- If the competition rules or FAQ change (licence, media limits, deadline timezone), follow the latest official page; keep receipts of your submission.
- Do not add raw data, credentials, or private notebooks to the public entry: attached private notebooks become public after the deadline.

## 7. Placeholder tracker

All placeholders were resolved before submission (verified with `grep -rn "\[LIVE_DEMO_URL\]\|\[GITHUB_URL\]\|\[VIDEO_URL\]\|\[KAGGLE_NOTEBOOK_URL\]" .`):

| Placeholder | Where | Value used |
|---|---|---|
| `[LIVE_DEMO_URL]` | `docs/writeup.md`, `README.md`, this file | https://wangchenghaois.github.io/pawfund/ |
| `[GITHUB_URL]` | `docs/writeup.md`, this file | https://github.com/wangchenghaois/pawfund |
| `[VIDEO_URL]` | `docs/writeup.md`, `README.md`, `docs/demo-video.md` | https://youtu.be/ZVLceWn9cmw |
| `[KAGGLE_NOTEBOOK_URL]` | `README.md`, this file | https://www.kaggle.com/code/ylxs413/pawfund-small-moments-real-care-days |

## 8. Files judges will look at (sanity map)

| Requirement | Where it is answered |
|---|---|
| Working system testable with fresh inputs | `app/index.html` / live URL; Shelter Console live scoring, Model Lab simulator, checkout with fresh amounts |
| Real data science / ML | `notebook/pawfund.ipynb`; `docs/model-card.md`; Model Lab |
| Notebook validation | §Validation of `docs/writeup.md`; notebook cells 7–11 (risk) and 19–25 (policy); `tests/parity_test.js` + `tests/e2e_test.py` |
| Who pays / how money reaches PetFinder.my, shelters, rescuers | §Who pays of `docs/writeup.md`; `docs/money-flow.md`; Money page flow diagram |
| Simulated payment / sponsor mechanisms | `docs/money-flow.md` §3–§7; checkout + receipt + payout in app; Money page |
| Hosting + inference per 1,000 active users vs funds raised | `docs/cost-model.md`; Money page scenario cards; notebook §4 |
| Writeup ≤ 1,500 words | `docs/writeup.md` (1,435 on Kaggle; 1,456 local whitespace tokens) |
| Media: cover, screenshots, ≤ 3 min video | `media/cover.png` / `media/cover-card.png`, `media/screenshots/`, `media/pawfund_demo.mp4` |
| Public repo / open-source licence | MIT `LICENSE`, CC BY 4.0 `NOTICE.md`, `README.md` |
| No secrets / no raw data redistribution | `.gitignore`; no credentials in repo; notebook exports aggregates only |
| Pilot / feasibility / guardrails | `docs/pilot-plan.md`; Money page pilot and guardrails |
