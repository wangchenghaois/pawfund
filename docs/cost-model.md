# Cost Model — hosting, inference and funds raised per 1,000 active users

All figures are in Malaysian ringgit (RM) unless stated. Reproduce them in `notebook/pawfund.ipynb` §4 or `artifacts/unit_economics.csv`. Assumptions are as of **December 2026** and are planning estimates, not vendor quotes.

## 1. What costs money — and what does not

| Cost line | Monthly cost per 1,000 active users | Notes |
|---|---:|---|
| **Model inference** (risk + next-ask) | **RM0.00** | Both models are exported as coefficients (`app/js/models.js`, ~512 KB) and run in the supporter's browser via `app/js/engine.js`. No server, no GPU, no LLM, no per-request API call. |
| **Static hosting + CDN** | ~RM16.80 ($4) | Static HTML/CSS/JS + model file on a CDN. Free tiers (GitHub Pages, Cloudflare Pages, Netlify) can make this RM0. |
| **Small functions/domain allowance** | ~RM8.40 ($2) | Payment-intent creation, webhook verification and payout status in production; demo needs none. |
| **Total hosting + inference** | **RM25.20** | Budgeted as **$6/month** at **RM4.20/USD** (Cloudflare paid Workers plan ~$5 + amortised domain ~$1). |

Everything else in the demo is free: the app has no database, no server rendering and no third-party analytics. State lives in the visitor's browser.

**Payment processing is not an infrastructure cost.** It is deducted per gift before "net raised" so it never inflates the hosting ratio. See §3.

## 2. Scenarios per 1,000 monthly active users (MAU)

Let `yield = RM1.00412` net per eligible care moment — the held-out simulator result for the ML ask policy (see model card). Each scenario multiplies eligible moments per MAU by a yield assumption:

| Scenario | Assumption | Net raised / month | Hosting + inference / month | Infra as % of funds | Funds raised per RM1 infra |
|---|---|---:|---:|---:|---:|
| **Conservative** | 1.0 eligible moment per MAU; real-world yield is only **20%** of the simulator | **RM200.82** | RM25.20 | **12.6%** | **7.97×** |
| **Base** | 1.5 eligible moments per MAU; simulator yield | **RM1,506.19** | RM25.20 | **1.67%** | **59.77×** |
| **Upside** | 2.5 eligible moments per MAU; simulator yield × 1.2 (+20% from better targeting / seasonality) | **RM3,012.37** | RM25.20 | **0.84%** | **119.54×** |

Formulas (from the notebook):

```
Conservative = 1,000 × 1.0 × 1.00412 × 0.20 = RM200.82
Base         = 1,000 × 1.5 × 1.00412        = RM1,506.19
Upside       = 1,000 × 2.5 × 1.00412 × 1.20 = RM3,012.37
```

Even in the **Conservative** case, every RM1 of hosting and inference is matched by about **RM8** of net funds for shelters. The headline claim uses only the Conservative and Base rows; Upside is shown for completeness.

**Policy lift at the same volume** (vs always asking RM10): Conservative +RM54/month, Base +RM407/month, Upside +RM814/month. This is the value of the next-ask policy after payment fees, before hosting.

## 3. Payment fees (the real variable cost)

Illustrative Malaysian rates used in the notebook and app, as of December 2026:

| Method | Assumed fee | Effective on RM20 |
|---|---|---|
| **FPX** (default in the app) | RM1.25 + 8% SST = **RM1.35 flat** | RM1.35 (6.75%) |
| **Card** (local, illustrative) | 1.8% + 8% SST = 1.944% | RM0.39 (1.94%) |
| **Blended assumption in notebook** | 80% FPX / 20% card | `net(a) = a − (0.80 × 1.35 + 0.20 × 0.01944a)` |

- Net to the shelter under the notebook's blended mix: `net(5) = RM3.90`, `net(10) = RM8.88`, `net(20) = RM18.84`, `net(50) = RM48.73` (the flat FPX component dominates small asks). In the browser checkout, fees are computed on the actual chosen method: e.g. RM20 by FPX → RM1.35 fee, **RM18.65 net**; RM50 by FPX → RM1.35 fee, **RM48.65 net**; RM20 with the optional top-up → donor pays RM21.35, shelter receives **RM20.00**.
- **Who absorbs it:** the donor pays the gift, and can optionally tick a top-up that covers the fee. If unchecked, the shelter receives gift minus fee. PawFund's cut is **RM0**.
- International cards cost materially more; the app defaults to FPX and labels the fee before payment. Recheck gateway pricing before launch and model the real method mix from pilot data.

## 4. Scale check

Hosting grows sublinearly because the app is static; the planning allowance doubles for 10k MAU and is 6× for 100k MAU (functions/payment volume), not 100×.

| Monthly active users | Hosting + inference / month | Cost per 1,000 MAU | Conservative net funds / month |
|---:|---:|---:|---:|
| 1,000 | RM25.20 | RM25.20 | RM200.82 |
| 10,000 | RM50.40 | RM5.04 | RM2,008.25 |
| 100,000 | RM151.20 | RM1.51 | RM20,082.47 |

All three rows are **above** the Conservative funds estimate by 8× or more; at 100k MAU the infrastructure is under 1% of net funds even under Conservative assumptions.

## 5. Who covers the RM25.20 (not the gifts)

Gifts are never used for PawFund's running costs. Platform costs are covered by:

1. **Pilot sponsorship / founder funding:** about RM25–50 per month for the 1,000–10,000 MAU pilot — a trivial grant or CSR line item.
2. **Optional shelter Pro tool:** target **RM39/month** per shelter for batch CSV scoring, saved exports, multi-user access and priority support. The batch-scoring preview is visible in the Shelter Console today. At 100k MAU the hosting allowance is RM151.20/month — about four Pro subscriptions — so Pro revenue can stay small and optional.
3. **CSR / foundation sponsorship:** named hosting sponsor for the public app; no logo on receipts, no influence on rankings.

Donor fee top-ups go to the processing fee only; they do not fund PawFund.

## 6. What is excluded or uncertain

- **Retraining:** a CPU notebook run of a few minutes; no GPU. Cost is engineering time, not cloud spend (could run on free Kaggle/CI minutes).
- **Payment gateway setup, KYC, legal and accounting:** one-off or professional-service costs, not modelled per MAU.
- **Trust & safety / support:** in the pilot this is volunteer/part-time; at scale, a small share of Pro/CSR revenue. Not included in the RM25.20.
- **Real yield:** the donor yield is synthetic (RM1.004/moment). Conservative assumes 20% of it. The 8-week pilot measures actual take rate, average gift and repeat rate before any scale claim.
- **Currency and fee changes:** RM/USD and gateway fees will move; the app shows fee assumptions in the Money page and underlying JSON is a single constant.
- **Free tiers:** GitHub Pages/Cloudflare Pages free tiers can reduce hosting to ~RM0; the $6 allowance is deliberately conservative.

## 7. Bottom line

For every 1,000 monthly active users, PawFund costs about **RM25.20/month** to host and serves both ML models at **RM0 inference**, against **RM200.82/month** of net funds raised in the Conservative scenario (**~8×**) and **RM1,506.19/month** in the Base scenario (**~60×**). Payment fees are the material variable cost and are paid by donors or absorbed transparently before shelter receipts. This is a pre-launch estimate whose main uncertain input — donor yield — is exactly what the pilot is designed to measure.
