# Model Card — PawFund

Version 1.0 · December 2026 · Code MIT, documentation CC BY 4.0.

PawFund ships two small models. Both are exported as plain coefficients and run entirely in the browser (`app/js/engine.js` + `app/js/models.js`); there is no server-side inference and no third-party model. This card covers both.

---

## Model 1 — Overlooked-Risk Model

### Overview

| | |
|---|---|
| **Type** | Binary logistic regression with L2 regularisation, one-hot categoricals, standardised numeric features and TF-IDF word 1–2 grams |
| **Task** | Predict whether a pet listing will still be unadopted after 100 days (`AdoptionSpeed == 4`) |
| **Intended output** | Calibrated probability `P(AdoptionSpeed = 4)` plus the top positive/negative feature contributions shown in the app's "why this score?" panel |
| **Training data** | PetFinder.my Adoption Prediction starter `train.csv` (competition starter data, used under competition terms) — 14,993 rows, 5,595 unique `RescuerID` |
| **Target prevalence** | 28.0% |
| **Deployed version** | `artifacts/pawfund_artifacts.json` → `risk`; exported to `app/js/models.js` |
| **Source** | `notebook/pawfund.ipynb`, sections 1–2 |

### Intended use

- Rank open shelter campaigns and a shelter's review queue so that pets most likely to wait long are featured and funded first.
- Trigger and prioritise fundraising attention (which pets appear first in Care Moments, where recurring gifts are allocated).
- Show supporters an explainable, uncertainty-framed risk band and its drivers.

### Out of scope / misuse

- Not an adoption guarantee, diagnosis, breed assessment or a judgment about a pet's worth.
- Not a reason to deny care, hide a listing, or delay adoption.
- Not validated outside PetFinder.my's Malaysian listing population or for future years.
- Not a tool for inferring sensitive attributes about rescuers or the public.
- Not to be used to set prices, fees or eligibility.

### Features

- **Profile:** species (`Type`), age, breed 1/2, gender, colour count, maturity size, fur length, vaccination / deworming / sterilisation status, health, quantity, fee, state, photo count, video count, name presence.
- **Engineered text statistics:** description length, word count, punctuation, uppercase ratio, care-keyword counts.
- **Text:** TF-IDF (word 1–2 grams, `min_df=4`, `max_features=20,000`, sublinear TF, English stop words).
- **Excluded:** photos themselves, rescuer identity, anything from live PetFinder.my endpoints.

### Training and validation

- 5-fold **GroupKFold grouped by `RescuerID`** so every out-of-fold pet comes from a rescuer never seen in training.
- Final model refit on all rows with the same preprocessing; thresholds chosen from out-of-fold scores.
- No hyperparameter search on the held-out fold beyond a small fixed grid; HGB and a blend are reported only as benchmarks and are **not** deployed.

### Out-of-fold performance

| Model | ROC-AUC | PR-AUC | Brier | Log loss | ECE (10 bins) |
|---|---|---|---|---|---|
| Prevalence baseline | 0.4732 | 0.2673 | 0.2018 | 0.5934 | 0.0219 |
| Logistic, tabular only | 0.7444 | 0.5287 | 0.1706 | 0.5158 | 0.0143 |
| **Logistic + TF-IDF (deployed)** | **0.7519** | **0.5408** | **0.1685** | **0.5097** | **0.0095** |
| HistGradientBoosting benchmark | 0.7468 | 0.5345 | 0.1700 | 0.5144 | 0.0219 |
| 70/30 blend check (not deployed) | 0.7583 | 0.5499 | 0.1665 | 0.5042 | 0.0099 |

The deployed linear model is within ~0.006 AUC of the blend while staying a single sparse linear model that can be shipped as coefficients and explained to a donor. It beats the gradient-boosting benchmark on every probability metric.

**Calibration.** Reliability deciles from 5.1% predicted / 5.2% observed up to 69.8% predicted / 64.9% observed; ECE 0.95%. The highest decile is slightly optimistic (~4.9 points), so high-risk scores are shown as bands, not precise guarantees.

**Risk bands (from out-of-fold scores):**

| Band | Rule | Meaning in the product |
|---|---|---|
| Low | risk < 0.280 (≈ base rate) | standard listing |
| Watch | 0.280 ≤ risk < 0.452 | show a gentle "could wait longer" note |
| High | risk ≥ 0.452 (top 20%) | priority queue, featured for fundraising |

**Review capacity** (if a shelter can feature only a fraction of listings):

| Capacity | Risk cutoff | Precision | Recall | Lift vs base rate |
|---|---|---|---|---|
| Top 5% | 0.679 | 71.2% | 12.7% | 2.54× |
| Top 10% | 0.581 | 64.9% | 23.2% | 2.32× |
| Top 15% | 0.512 | 60.9% | 32.6% | 2.17× |
| **Top 20%** | **0.452** | **58.0%** | **41.5%** | **2.07×** |
| Top 30% | 0.359 | 51.6% | 55.3% | 1.84× |

**Error slices** (out-of-fold): cats AUC 0.739 (n=6,861), dogs 0.761 (n=8,132); age `<3m` 0.714 (n=5,986), `3–11m` 0.703 (n=5,258), `1–3y` 0.718 (n=2,858), `4–6y` 0.764 (n=648), `7y+` 0.711 (n=243); free-fee 0.750 (n=12,663), paid-fee 0.760 (n=2,330). Small slices have wider uncertainty; the full table is in `artifacts/error_analysis.csv`.

### Interpretability

Positive log-odds drivers (out-of-fold, full model): some breed categories, older age (`Age (log)` +0.86), longer description word count (+0.55), higher fee (+0.29); negative: some states, species/type indicators, longer character length, larger maturity size, certain colours, sterilised, more photos. Text associations include "adoption" (−1.80), "email" (−0.82), "adopted" (−0.73) versus "whatsapp" (+1.17), "baby" (+0.86), "contact furry" (+0.71). These are **historical associations**, not causal effects or keyword instructions.

### Limitations, fairness and ethics

- **Historical bias:** the starter data reflects which pets were listed and adopted in Malaysia in the dataset's period. A group could be scored higher because of historical disadvantage, not because of anything intrinsic. The score must never be shown as a verdict on a pet; it only orders attention and fundraising.
- **Rescuer leakage handled, but rescuer history unused:** grouped CV protects new rescuers; production could add rescuer history only after prospective validation.
- **Distribution shift:** recalibrate and re-run the notebook before use in another country, platform era or listing format.
- **Error costs:** a false "High" costs some donor attention on a pet that would have been adopted anyway; a false "Low" can delay help. The top-20% threshold favours precision for a limited review queue.
- **No sensitive personal data:** no rescuer or donor personal attributes are used.
- **Feedback loop:** if PawFund changes which pets get attention, future outcomes are no longer a clean label. Monitor calibration on new listings and keep an untouched comparison group in the pilot.

### Monitoring

Track monthly: calibration (predicted vs observed long stay) on newly matured listings, precision/recall at the top-20% threshold, drift in photo counts / description length / fee, and the share of "High" pets that are actually adopted within 100 days. Re-run the notebook and re-export if ECE > 0.03 or AUC drops by more than 0.03.

---

## Model 2 — Next-Ask Policy

### Overview

| | |
|---|---|
| **Type** | Contextual policy over four discrete actions (ask RM5 / RM10 / RM20 / RM50), implemented as a logistic conversion model plus an expected-net argmax |
| **Decision rule** | `a* = argmax_a P(give | x, a) × net(a)` |
| **Net value** | `net(a) = a − (0.8 × 1.35 + 0.2 × 0.01944 × a)` (80% FPX at RM1.35 flat, 20% card at 1.8% + 8% SST) |
| **Training data** | **Synthetic** donor log generated in `notebook/pawfund.ipynb` §3: 1,800 training donors, 700 held-out donors, 60% heuristic + 40% uniform logging policy with logged propensities |
| **Deployed version** | `artifacts/pawfund_artifacts.json` → `donor`; exported to `app/js/models.js` |
| **Source** | `notebook/pawfund.ipynb`, sections 3–4 |

### What the simulator assumes

- Five latent relationship states: `new` (25%), `casual` (30%), `pet_parent` (25%), `champion` (12%), `lapsed` (8%). The policy never sees the state, only observable history and context.
- Each eligible moment has a pet risk score, species match and moment type (virtual care, share, quiz, favourite).
- Baseline conversion rises with engagement, pet match, risk salience and a warm moment; given an ask `a`, conversion is multiplied by `exp(-(a / W)^1.5)` where `W` is the donor's latent comfort level.
- Rewards are net of payment fees. The logging policy records propensities so off-policy estimators are valid.
- All parameters are explicit in the notebook and stress-tested; they are assumptions, not measured PetFinder.my behaviour.

### Intended use

- Choose which of the four micro-gift amounts to suggest after a supporter completes a Care Moment.
- Show the expected net value of each amount so the supporter can see why the amount was chosen; the supporter may always give any amount.

### Out of scope

- Not a credit score, propensity-to-default model or ranking of supporters' worth.
- Not for amounts outside RM5–50, or for donors who have muted prompts or opted out.
- Not a claim about real donor price elasticity. The synthetic-data lift is a **method validation**; a live A/B test is required before scale claims.

### Evaluation

Held-out synthetic donors (700, never seen in training); conversion model AUC 0.772, PR-AUC 0.180, Brier 0.053, log loss 0.200, ECE 0.0068.

| Policy | True net / moment (simulator audit) | DR estimate | DR 95% CI (donor-clustered bootstrap) | IPS | Direct | Lift vs RM10 (true) |
|---|---|---|---|---|---|---|
| Always RM5 | RM0.415 | 0.445 | 0.375–0.514 | 0.459 | 0.419 | −43.4% |
| Always RM10 | RM0.733 | 0.653 | 0.551–0.753 | 0.662 | 0.726 | — |
| Always RM20 | RM0.919 | 0.910 | 0.756–1.076 | 0.899 | 0.911 | +25.4% |
| Always RM50 | RM0.592 | 0.508 | 0.328–0.739 | 0.491 | 0.827 | −19.3% |
| Legacy heuristic | RM0.937 | 0.964 | 0.774–1.189 | 0.941 | 0.979 | +27.9% |
| **PawFund ML policy** | **RM1.004** | **0.975** | **0.778–1.202** | **0.945** | **1.020** | **+37.1%** |
| Oracle (knows latent state) | RM1.075 | — | — | — | — | +46.7% |

- The ML policy closes about 79% of the gap between always-RM10 and the oracle (RM1.004 vs RM0.733 and RM1.075), and beats the hand-written legacy heuristic by RM0.067 per moment.
- **Sensitivity stress tests** (full data-generating process re-run): with generosity −0.35 logit, ML RM0.818 vs always-RM10 RM0.561 and always-RM20 RM0.738; with every donor 30% more price-sensitive, ML RM0.758 vs RM10 RM0.605 and RM20 RM0.670. The policy stays best in both, though the optimal mix shifts toward smaller asks.
- **Average chosen ask** is RM18.9 (not RM50): the policy does not simply maximise ask size.

### Behaviour learned

New and casual supporters are usually asked ~RM20, champions ~RM50, and lapsed donors RM5–10. The policy uses observed history and context, not hidden segments. In the app, persona presets reproduce these recommendations through the same JavaScript engine as checkout.

### Limitations and risks

- **Synthetic-data risk:** effect sizes depend on simulator assumptions. The +37% lift is not a field result; the pilot A/B test is the first real estimate.
- **Payment-fee assumptions:** rates are illustrative as of December 2026 and must be rechecked with the gateway; international cards are more expensive and are not modelled.
- **Fairness and pressure:** the policy only changes the suggested amount, never access to help, and is bounded to RM5–50. Guardrails (one nudge/day, four/week, quiet mode, one-click opt-out, no prompts for muted donors) are product rules outside the model.
- **Feedback and drift:** real donors will respond differently; log propensities or run randomised holdouts in production so the policy can be re-evaluated with IPS/DR rather than guessed at.
- **Donor trust:** every recommendation shows `P(give)`, expected net and a plain-language reason; the supporter can override it.

### Monitoring

Track net per eligible moment, take rate by ask amount, override rate, refund/chargeback rate, opt-out and complaint rate, and calibration of `P(give)` by arm. Re-estimate the policy only from randomised or propensity-logged data; keep a fixed-RM10 holdout as the control.

---

## Reproducibility and parity

- All random seeds, simulator parameters and model settings are in `notebook/pawfund_notebook.py` / `notebook/pawfund.ipynb`.
- The JavaScript engine is checked against Python on exported synthetic vectors: **1,711 checks pass**; max absolute difference 4.40e-9 (risk) and 4.91e-9 (donor); 540-profile donor grid agrees on the chosen ask.
- No raw dataset rows, photos or descriptions are exported to `app/`. Parity vectors are synthetic.
- Run `node tests/parity_test.js` and `python tests/e2e_test.py` after any change to `models.js`, `engine.js` or payment logic.
