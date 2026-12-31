# PawFund — Small moments, real care days

**Kaggle entry for [PetFinder.my — AI Fur Good](https://www.kaggle.com/competitions/petfinder-ai-fur-good) (2027).**

PawFund is a working, near-zero-cost digital fundraising system for PetFinder.my, shelters and rescuers. It turns everyday pet-lover micro-interactions — virtual care, a quiz, a shared story, a favourite — into small, verified gifts for the rescue pets a machine-learning model says are most likely to be overlooked, and asks each supporter for the amount that fits them.

- **Live app (sandbox):** https://wangchenghaois.github.io/pawfund/ — or open [`app/index.html`](app/index.html) directly; it works offline on `file://`.
- **Demo video (2:48):** https://youtu.be/ZVLceWn9cmw — also committed at [`media/pawfund_demo.mp4`](media/pawfund_demo.mp4).
- **Public notebook:** https://www.kaggle.com/code/ylxs413/pawfund-small-moments-real-care-days — mirror at [`notebook/pawfund.ipynb`](notebook/pawfund.ipynb).
- **Kaggle writeup:** [`docs/writeup.md`](docs/writeup.md) — **1,435 words on Kaggle's counter** (limit 1,500; 1,456 local whitespace tokens). Submitted 2026-12-31: https://www.kaggle.com/competitions/petfinder-ai-fur-good/writeups/new-writeup-1798704043732

![PawFund cover](media/cover.png)

## What is in the app

| Surface | What a judge can do with fresh inputs |
|---|---|
| **Care Moments** (`#give`) | Pick one of five synthetic supporter personas, open a pet, start a care moment, see the ML-suggested amount and its expected-value table, check out in a clearly labelled sandbox (FPX/card, optional fee top-up, optional monthly PawPal), and get a receipt with gift / fee / net / care days. Gifts over a campaign goal overflow to the next-priority pet automatically. |
| **Shelter Console** (`#shelter`) | Add a brand-new pet (species, age, fee, photos, description). The exported model scores it live, suggests a care-day goal, and inserts it into the priority queue and public grid. Browse campaigns, the donation ledger, simulated payouts, CSV export and a Pro batch-scoring preview. |
| **Model Lab** (`#lab`) | Inspect both models: validation metrics, calibration, review capacity, error slices, risk drivers, off-policy evaluation, sensitivity, and an interactive next-ask simulator that runs the same JavaScript policy as checkout. |
| **Money flow** (`#money`) | Who pays, how money reaches shelters, fee maths, unit economics per 1,000 active users, scale table, risk guard-cards, the pilot plan, guardrails and FAQ. |

Everything in the demo — pets, shelters, supporters, gifts, payouts, donor log — is **synthetic** and labelled as such. No raw PetFinder.my rows or photos are shipped to the browser, and the app never calls PetFinder.my.

## Quick start

```bash
# Option 1: just open the file
start app/index.html            # Windows
# open app/index.html           # macOS

# Option 2: any static server
cd app && python -m http.server 8000   # http://localhost:8000
```

There is no build step, no backend, no sign-up, no network request. State lives in browser `localStorage`; **Reset demo** restores the eight synthetic pets.

### Deploying the live link

The app is the `app/` folder. Any static host works:

Live app: https://wangchenghaois.github.io/pawfund/ (GitHub Pages, deployed by [`.github/workflows/pages.yml`](.github/workflows/pages.yml)). Video: https://youtu.be/ZVLceWn9cmw. The other hosts below are alternatives if you ever want a custom domain:

- **Netlify:** import the repository — [`netlify.toml`](netlify.toml) already sets `publish = "app"`.
- **Vercel:** import the repository — [`vercel.json`](vercel.json) sets `outputDirectory` to `app`.
- **Cloudflare Pages:** build output directory `app`, no build command.

The public Kaggle notebook is at https://www.kaggle.com/code/ylxs413/pawfund-small-moments-real-care-days. The numbers in the docs and the deployed app weights are synced to that Kaggle run (predictions may differ from a local re-run at the 1e-7 level due to solver variance).

## The two models

### 1. Overlooked-risk model — real starter data

- **Target:** `AdoptionSpeed == 4` (not adopted after 100 days; base rate 28.0%).
- **Data:** PetFinder.my Adoption Prediction starter `train.csv` — 14,993 listings, 5,595 rescuers.
- **Validation:** 5-fold **GroupKFold by `RescuerID`** (out-of-fold metrics).
- **Model:** logistic regression + TF-IDF word 1–2 grams (C = 0.25, 20k features, min_df = 4), one-hot categoricals and engineered numeric/text features. Exported as coefficients and re-implemented in vanilla JS.
- **Results:** ROC-AUC **0.7519**, PR-AUC **0.5408**, Brier **0.1685**, log loss **0.5097**, ECE **0.0095**. Tabular-only logistic 0.7444 AUC; HistGradientBoosting 0.7468; 70/30 blend 0.7583 (not deployed).
- **Use in product:** risk bands `Low < 0.280` (≈ base rate), `Watch < 0.452`, `High ≥ 0.452` (top 20%). Featuring the top 20% catches **41.5%** of future long-stay pets at 58.0% precision — 2.07× the base rate.

### 2. Next-ask policy — documented synthetic donor log

- **Why synthetic:** PetFinder.my has no public donor transaction log. A transparent simulator with five latent donor states, a care-moment context, a hidden conversion curve and randomised logging is generated in the notebook; every assumption is visible and sensitivity-tested.
- **Split:** 1,800 training donors / 700 held-out donors (by donor). 60% heuristic + 40% uniform logging gives propensity overlap.
- **Model:** logistic regression on ask, giving history, context and interactions; the policy asks the amount in RM5/10/20/50 that maximises `P(give) × net(after payment fee)`.
- **Results on held-out donors:** true net per eligible moment **RM1.004** (ML) vs RM0.733 (always RM10, **+37.1%**), RM0.919 (always RM20, +9.3%), RM0.592 (always RM50); oracle 1.075. Doubly-robust estimate **0.975** (95% donor-clustered bootstrap CI 0.778–1.202); IPS 0.945; direct 1.020.
- **Caveat:** this validates the method inside a simulator, not real donor behaviour. The 8-week pilot replaces it with measured outcomes.

## Money and unit economics

- **Donor pays** the gift and optionally a top-up covering the processing fee. **PawFund takes RM0 from gifts.**
- **Payment fee** (illustrative, Dec 2026): FPX RM1.25 + 8% SST = **RM1.35** flat; card 1.8% + 8% SST. The notebook blends 80% FPX / 20% card when computing net: `net(a) = a − (0.8 × 1.35 + 0.2 × 0.01944 × a)`.
- **Inference cost is RM0** because both models run in the browser; hosting/CDN/functions/domain is budgeted at **$6/month ≈ RM25.20**.
- **Per 1,000 monthly active users:** Conservative **RM200.82** net raised vs RM25.20 cost (12.6%, 7.97×); Base **RM1,506.19** (1.7%, 59.77×); Upside (2.5 moments/MAU and +20% yield) **RM3,012.37** (0.84%, 119.54×).
- **Scale:** 10k MAU → RM50.40/month (RM5.04 per 1,000); 100k MAU → RM151.20/month (RM1.51 per 1,000).
- **Platform costs** are sponsored during the pilot, then covered by an optional shelter Pro tool (target RM39/month) and CSR sponsorship — never from gifts.
- **Sandbox only:** checkout, receipts, PawPal renewals and payouts are simulated in `localStorage`; no card data is collected and no real money moves. Production needs a licensed gateway, split/scheduled payouts to verified shelters/rescuers, KYC and human review. PetFinder.my is the distribution and trust partner, not a payment intermediary.

More detail: [`docs/money-flow.md`](docs/money-flow.md), [`docs/cost-model.md`](docs/cost-model.md), [`docs/pilot-plan.md`](docs/pilot-plan.md).

## Screenshots

| Care Moments | Personalised ask | Sandbox checkout | Receipt with overflow |
|---|---|---|---|
| ![](media/screenshots/01-care-moments.png) | ![](media/screenshots/02-personalised-ask.png) | ![](media/screenshots/03-sandbox-checkout.png) | ![](media/screenshots/04-sandbox-receipt.png) |

| Shelter intake live score | Ledger + payout | Model Lab | Money flow |
|---|---|---|---|
| ![](media/screenshots/06-shelter-intake-live-score.png) | ![](media/screenshots/07-shelter-ledger.png) | ![](media/screenshots/09-model-lab-risk.png) | ![](media/screenshots/12-who-pays-money-flow.png) |

All 13 screenshots are in [`media/screenshots/`](media/screenshots).

## Repository layout

```
pawfund/
├─ app/                     static app (deploy this folder)
│  ├─ index.html
│  ├─ css/styles.css
│  └─ js/  models.js (exported coefficients) · engine.js (pure-JS inference)
│          data.js (synthetic demo state) · app.js (state, router, payments)
│          views-give.js · views-shelter.js · views-lab.js · views-money.js
├─ notebook/
│  ├─ pawfund.ipynb         executed public notebook (0 errors, figures inline)
│  └─ pawfund_notebook.py   jupytext source of truth
├─ artifacts/               exported metrics, weights, parity vectors, CSVs, figures
├─ scripts/                 export_models.py · capture_screenshots.py · build_cover.py
│                           make_voice.py · record_demo.py · assemble_video.py · demo_script.json
├─ tests/                   parity_test.js (1,711 checks) · e2e_test.py (84 checks)
├─ media/                   cover.png · pawfund_demo.mp4 · screenshots/ · voice/ (generated)
├─ docs/                    writeup · model card · cost model · money flow · pilot plan
│                           demo video script · submission checklist · data & credits
├─ data/raw/                local-only starter data, git-ignored
├─ LICENSE                  MIT (code)
└─ NOTICE.md                data credit + CC BY 4.0 docs licence
```

## Reproduce it

**Notebook (CPU, ~3 minutes):** on Kaggle, attach the competition data and run all cells. Locally:

```bash
pip install nbformat jupytext nbconvert ipykernel pandas numpy scikit-learn matplotlib
jupytext --to notebook notebook/pawfund_notebook.py -o notebook/pawfund.ipynb
python -m nbconvert --to notebook --execute notebook/pawfund.ipynb --inplace \
  --ExecutePreprocessor.timeout=1800 --ExecutePreprocessor.kernel_name=python3
python scripts/export_models.py          # artifacts/pawfund_artifacts.json -> app/js/models.js
```

**Tests:**

```bash
node tests/parity_test.js                # JS vs Python inference, fees, invariants (1,711 checks)
python tests/e2e_test.py                 # Playwright + Chrome on file:// (84 checks, needs playwright)
```

**Media (optional):**

```bash
python scripts/capture_screenshots.py    # 13 product screenshots
python scripts/build_cover.py            # 1600x900 cover
python scripts/make_voice.py             # edge-tts narration (needs network)
python scripts/record_demo.py            # Playwright screen recording
python scripts/assemble_video.py         # mixes voice + lower-thirds -> media/pawfund_demo.mp4
```

## Licences and credits

- **Code:** MIT — see [`LICENSE`](LICENSE).
- **Documentation, writeup, cover and original illustrations:** CC BY 4.0 — see [`NOTICE.md`](NOTICE.md).
- **Data:** PetFinder.my Adoption Prediction starter dataset, used under the competition's terms; credit to PetFinder.my. No live scraping, and no raw rows or photos are redistributed. The donor log and all demo content are synthetic.
- The demo pet portraits are original inline SVG illustrations generated by the app; no PetFinder.my photos are used.

## Honest limitations

- Donor behaviour and all money flows are simulated; the +37% lift is a simulator result, not a field result.
- The risk model is trained on historical Malaysian listings; recalibrate before other markets or rescuer cohorts, and treat the score as a prioritisation aid only.
- Payment fee assumptions (December 2026) must be rechecked with the gateway; international cards cost more.
- Live payments require gateway onboarding, KYC, verified payouts and legal review before any real gift is accepted.
