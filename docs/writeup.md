# PawFund — Small moments, real care days

**A working, near-zero-cost fundraising layer that turns everyday pet-lover moments into small, verified gifts for the rescue pets most likely to be overlooked.**

> Links: live app https://wangchenghaois.github.io/pawfund/ · code https://github.com/wangchenghaois/pawfund · notebook https://www.kaggle.com/code/ylxs413/pawfund-small-moments-real-care-days · demo video https://youtu.be/ZVLceWn9cmw (2:48)

## The problem

Rescue pets that stay unadopted for more than 100 days keep accumulating food, medical and boarding costs. Donations usually arrive through one-off, generic appeals, so the pets who will wait longest are not the ones who get attention, and small donors never learn whether a gift mattered. PawFund makes two decisions with machine learning — **which pets need attention first** and **how much to ask each supporter** — and turns them into a working donation flow with a transparent ledger and RM0 platform cut on gifts.

## The product

PawFund is a static web app with four surfaces, all testable offline with no sign-up:

- **Care Moments** (supporter): virtual care, a short quiz, sharing a story or favouriting a pet. Each moment ends in a personalised small ask (RM5–50), an explanation, a sandbox checkout (FPX or card, optional fee top-up, optional monthly PawPal) and a receipt showing gift, fee, net and care days.
- **Shelter Console**: a fresh intake form is scored live by the deployed model, given a suggested care-day goal, added to the priority queue and public grid, then tracked through a donation ledger, simulated payouts and CSV export. A Pro batch-scoring preview is included.
- **Model Lab**: validation metrics, calibration, review-capacity table, error slices, risk drivers, off-policy evaluation and an interactive next-ask simulator.
- **Money flow**: who pays, the unit economics, an eight-week pilot and guardrails.

Every demo pet, shelter, gift, payout and donor is synthetic and labelled. No raw PetFinder.my rows or photos are shipped to the browser and the app never calls PetFinder.my.

## Who pays, and how money reaches shelters

The **donor pays** the gift and, optionally, a top-up that covers the processing fee. The **payment provider charges** the only mandatory deduction: about 80% FPX at RM1.25 + 8% SST = RM1.35 flat, and 20% cards at 1.8% + 8% SST; international cards cost more, so FPX is the default. **PawFund takes RM0 from gifts.**

In this prototype, checkout, receipts, PawPal renewals and payouts are **simulated** in browser storage; no real money moves and no card data is collected. In production the same flow uses a licensed payment gateway with split or scheduled payouts to **verified shelter/rescuer bank accounts**. PetFinder.my is the distribution and trust partner — verifying shelters, hosting the entry point and receiving monthly impact reports — not a payment intermediary. A gift that exceeds a campaign goal overflows first to the next-priority open campaign in the same shelter, then the global queue; the receipt shows every split. If every campaign is funded, the remainder is parked on that shelter's care fund.

PawFund's own running costs (about RM25 a month per 1,000 active users) are sponsored during the pilot and afterwards covered by an optional shelter **Pro** tool (target RM39 a month for batch scoring and exports) plus CSR sponsorship. Gifts are never used to pay for hosting. Production onboarding needs a gateway agreement, KYC on shelters and rescuers, payout verification, a ledger reconciliation process and human review of anomalies.

## Model 1 — who is overlooked

Using PetFinder.my's Adoption Prediction starter data (14,993 listings, 5,595 rescuers), I define the target as `AdoptionSpeed == 4` (not adopted after 100 days; base rate 28.0%). Because listings from one rescuer share conditions and audiences, I validate with **5-fold GroupKFold by `RescuerID`**; every validation pet comes from an unseen rescuer.

Features are profile fields (species, age, breed, gender, colour count, maturity, fur, vaccination/deworming/sterilisation, health, quantity, fee, state, photos, videos, name), engineered text statistics and TF-IDF word 1–2 grams over descriptions. The deployed model is a single sparse **logistic regression with TF-IDF** (C = 0.25, 20k features), chosen for calibration, interpretability and tiny browser footprint. Out-of-fold results: **ROC-AUC 0.7519, PR-AUC 0.5408, Brier 0.1685, log loss 0.5097, ECE 0.0095**. A tabular-only model scores AUC 0.7444, a histogram gradient-boosting benchmark 0.7468 and a 70/30 blend 0.7583 — the linear model is within 0.007 AUC of the blend while staying explainable. Calibration deciles track observed rates closely. If a shelter can feature only the **top 20%**, the model catches **41.5%** of future long-stay pets at 58.0% precision, 2.07× the base rate.

The score powers the app's "why this score?" drivers and the priority queue. It is a prioritisation aid, not a diagnosis or an adoption guarantee; the biggest associations are age, special health needs, fees and urgent/medical language, while more photos and vaccinated/sterilised status lower risk. These are historical associations, not instructions to stuff keywords.

## Model 2 — how much to ask

PetFinder.my has no public donor transaction log, so I built a documented **synthetic donor simulator**: five unobserved relationship states (new, casual, pet parent, champion, lapsed), a care-moment context, and a conversion probability that falls with ask size as `exp(-(a/W)^1.5)`. A heuristic-plus-40%-uniform logging policy records propensities. There are **1,800 training donors and 700 held-out donors**, split by donor.

The conversion model (logistic regression with history, context and interactions; held-out AUC 0.772, ECE 0.007) predicts probability of giving; the policy picks the amount maximising `P(give) × net amount` after payment fees. On held-out donors the **ML policy earns RM1.004 net per eligible moment**, versus RM0.733 for always-RM10 (**+37.1%**), RM0.919 for always-RM20 (+9.3%) and RM0.592 for always-RM50; an oracle that knows hidden states reaches RM1.075. Doubly-robust off-policy estimates agree (RM0.975, 95% donor-clustered bootstrap CI 0.778–1.202; IPS 0.945; direct 1.020). The policy learns what a good fundraiser would: about RM20 for new/casual givers, RM50 for champions and RM5–10 for lapsed donors. Results survive stress tests where generosity drops or every donor is 30% more price-sensitive. This is evidence the method works in a defensible simulator, not a claim about real PetFinder.my donors — the pilot replaces it with real outcomes.

## Operating cost vs funds raised

Both models are exported as coefficients and run **in the browser**, so inference is RM0 and no server or GPU is needed. Static hosting, CDN and a small functions/domain allowance are budgeted at **$6/month ≈ RM25.20** (4.20 MYR/USD). Per **1,000 monthly active users**, payment fees are already netted out of gift values:

| Scenario per 1,000 MAU | Net raised / month | Hosting + inference | Infra as % of funds | Funds per RM1 infra |
|---|---|---|---|---|
| Conservative (20% yield, 1 moment/MAU) | RM200.82 | RM25.20 | 12.6% | 7.97× |
| Base (simulator, 1.5 moments/MAU) | RM1,506.19 | RM25.20 | 1.7% | 59.77× |
| Upside (simulator, 2.5 moments/MAU, +20% yield) | RM3,012.37 | RM25.20 | 0.84% | 119.54× |

Costs scale sublinearly: 10,000 MAU is budgeted at RM50.40/month (RM5.04 per 1,000) and 100,000 MAU at RM151.20 (RM1.51 per 1,000). Even the conservative case raises about 8× the infrastructure cost. Payment processing remains the main variable cost; the optional donor top-up and a sponsor covering it improve shelter receipts further.

## Validation and what judges can test

The public notebook reproduces both models end-to-end from the starter data in a few CPU minutes. The app's JavaScript engine is tested against Python predictions: **1,711 checks pass**, maximum risk difference 4.40e-9 and donor 4.91e-9. A **84-check browser E2E test** drives the real UI on `file://` with zero console errors: switching personas, making gifts, fee top-up, PawPal, overflow, receipts, shelter intake with fresh inputs, payouts, CSV export, batch scoring and reset.

Try a fresh pet in **Shelter Console** (score, goal, queue appear immediately), move the sliders in **Model Lab**, then give RM20 to Ciku — whose goal needs RM10 — and watch RM10 overflow to Mimi with a receipt showing RM18.65 net after the RM1.35 FPX fee. Everything is reversible with Reset demo.

## Feasibility and next steps

The next step is an **8-week pilot** with three to five verified Malaysian shelters: a randomised A/B test of the ML ask policy against a fixed RM10 ask, measured on net per eligible moment, repeat-gift rate, payout cycle time and calibration, with pre-registered success gates. Guardrails are product rules, not learned behaviour: at most one nudge a day and four a week, a quiet mode, RM5–50 asks, one-click opt-out, no stored card data, verified payouts and human review of anomalies.

Main risks: donor behaviour is synthetic until the pilot; the risk model is historical and Malaysian, so recalibrate before new markets or rescuer cohorts; payment rates as of December 2026 must be rechecked; and trust depends on the ledger staying public. PawFund is open source (MIT for code, CC BY 4.0 for docs), has no physical logistics, and can launch on a static host in minutes.

**Small moments, real care days.**
