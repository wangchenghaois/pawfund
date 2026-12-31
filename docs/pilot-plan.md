# 8-Week Pilot and A/B Plan

Purpose: replace simulator assumptions with measured donor behaviour, prove the payout ledger with real Malaysian shelters, and decide whether PawFund scales. This plan is also summarised in the app's **Money → Earn the right to scale** section.

## 1. Objectives and pre-registered hypotheses

**Primary hypothesis (H1).** On eligible care moments, the ML next-ask policy produces **higher net contribution per eligible moment** than a fixed RM10 ask, after payment fees.

**Secondary hypotheses.**
- H2: The risk model's out-of-fold calibration holds on newly listed pets (ECE ≤ 0.03, top-20% precision within ±10 points of 58%).
- H3: Gifts can be reconciled and paid out to verified shelters within 7 days with zero unexplained ledger differences.
- H4: Small asks and guardrails do not harm donor trust (opt-out ≤ 1.5% of prompted supporters, complaint rate ≤ 1 per 1,000 prompts).

**Explicitly not claimed before the pilot:** real-world lift size, real donor price elasticity, real yield per moment, long-run retention.

## 2. Scope and partners

- **Shelters/rescuers:** 3–5 verified Malaysian participants recruited through PetFinder.my (mix of one large shelter, two mid-sized, one small rescuer). Each signs a simple pilot agreement covering data use, payout account, fee disclosure and either party's right to exit.
- **Donors:** existing or new PetFinder.my community members who opt in to PawFund during the pilot; **no donor is enrolled without an explicit opt-in**, and all prompts include a one-click mute/opt-out.
- **Pets:** real shelter pets during the pilot, listed through the Shelter Console. PawFund does not scrape PetFinder.my; shelters (or PetFinder.my with shelter consent) supply the listing fields already on the profile.
- **Payments:** sandbox for weeks 1–2 while gateway onboarding completes; live RM5–50 gifts from week 3 once KYC, gateway approval and payout accounts are in place. If gateway approval is delayed, the pilot runs longer in sandbox and only trust/UX hypotheses (H2, part of H4) are read out.

## 3. Timeline

| Week | Phase | Key activities | Exit gate |
|---|---|---|---|
| **0** (before launch) | Setup | Recruit shelters; pre-register analysis; instrument events with hashed donor IDs; verify payout accounts; set up fixed-RM10 control; legal/PDPA review; freeze model export | 3 shelters signed, gateway sandbox working, dashboards live |
| **1** | Dry run (sandbox) | Shelter staff add pets, score and publish campaigns; team runs test gifts and a payout in sandbox; 1:1 onboarding calls; fix intake and ledger issues | Zero reconciliation errors; all shelters can add a pet and export a ledger |
| **2** | Soft launch (sandbox / small live) | Invite 50–100 warm supporters; check prompt frequency caps, quiet mode, receipts, refunds; calibrate risk scores on any newly matured listings | No P0/P1 bugs; prompt volume within guardrails |
| **3–4** | Live A/B, wave 1 | Randomise opted-in supporters 50/50 (donor-level) to ML ask vs fixed RM10; weekly monitoring; first live payouts | ≥ 1,000 eligible moments; payout cycle ≤ 7 days |
| **5–6** | Live A/B, wave 2 | Continue randomisation; add new pets to test live risk scoring; mid-point guardrail review (futility/trust check) | ≥ 2,500 cumulative eligible moments; no trust breach |
| **7** | Analysis | Lock data; donor-clustered bootstrap; calibration on new listings; shelter interviews; reconcile ledger to bank statements | Pre-registered analysis complete |
| **8** | Decision & handover | Go / iterate / stop against the gates below; publish impact + methodology note; decide Pro/CSR funding for scale | Written decision and public report |

## 4. Experimental design

- **Unit of randomisation:** supporter (donor), not moment, to avoid cross-arm contamination within a person. 50/50 split, stratified by shelter and by recency (new vs returning).
- **Eligible moment:** a supporter completes a care action (virtual care, quiz, share, favourite) on a pet with an open campaign, is not in quiet mode, has not exceeded the frequency cap, and is shown an ask. Both arms have identical UX, fees, allocation rules and guardrails — only the suggested amount differs.
- **Control:** fixed RM10 suggestion (current common practice).
- **Treatment:** ML policy suggestion among RM5/10/20/50, with the same "why this ask?" explanation and the same freedom to choose another amount.
- **Primary metric:** **net contribution per eligible moment** = (gift amount − gateway fee, plus any donor top-up that covers the fee) ÷ eligible moments, assigned to the randomised arm regardless of whether a gift occurred (intention-to-treat).
- **Secondary metrics:** take rate per moment, average gift (given), average net per *giver*, net per active supporter, repeat-gift rate at 30 days, PawPal opt-in rate, opt-out/mute rate, complaint rate, refund/chargeback rate, chosen ask vs suggested ask, risk-model calibration on new listings, days from gift to payout, ledger-to-bank reconciliation gap, shelter staff time per pet.
- **Guardrail metrics:** prompts per supporter per day/week (hard caps 1/day, 4/week), quiet-mode use, opt-out rate, support tickets per 1,000 donors, any incident involving wrong payout or data exposure.
- **Analysis:** intention-to-treat difference in means with 95% CIs from a **donor-clustered bootstrap** (5,000 resamples); pre-registered primary metric only; secondary metrics labelled exploratory; calibration by decile; no peeking to stop early except pre-defined guardrail thresholds. With donor-level randomisation, variation in eligible moments per donor is handled by the clustered bootstrap. Record the achieved eligible moments, donors, and events; if the pilot is underpowered, report the CI and do not claim a lift.

## 5. Sample-size reality check

The pilot is a **directional test plus guardrail check**, not a confirmatory trial. For planning only: if 1,000 opted-in supporters generate 2–4 eligible moments each over 8 weeks (2,000–4,000 moments) and per-moment net has a standard deviation around RM8–12 (typical for sparse micro-gifts), the minimum detectable difference at 80% power is roughly RM0.9–1.8 per moment — larger than the simulated RM0.27 gap to RM10. So the pilot is likely to be underpowered for a statistical claim on its own. It is sized to:

1. verify that real lift is not negative (CI lower bound, or non-inferiority at a −10% margin);
2. measure take rate, fee burden and opt-out with useful precision;
3. test operations, calibration and trust end to end;
4. generate the propensity/take-rate data needed to design a larger, properly powered trial (or switch to a randomised holdout in steady state).

If the observed effect is positive but the CI is wide, the decision is **iterate and extend**, not "proven".

## 6. Go / iterate / stop gates (pre-registered)

**GO to a broader launch if all are true after week 7:**
- Net per eligible moment (ML arm) is **not worse** than control: point estimate ≥ control, and the 95% lower bound is above **−10%** of control; no evidence of harm in any guardrail.
- Opt-out/mute rate ≤ **1.5%** of prompted supporters; complaints ≤ **1 per 1,000 prompts**; zero unresolved P0 trust incidents.
- Risk model on newly listed pets: ECE ≤ **0.03** and top-20% precision ≥ **48%** (within ~10 points of the 58% validation figure), or a documented recalibration is ready.
- Ledger reconciles to gateway/bank records with **RM0 unexplained difference**; ≥ 90% of gifts paid out or scheduled within **7 days**.
- At least **2 shelters** say they would continue; hosting cost ≤ **15% of net funds** in the pilot (Conservative case is 12.6%).

**ITERATE if:** positive signal but CI too wide; friction in intake/payouts; opt-out 1.5–3%; calibration drifting but fixable. Run a second 8-week cycle with the fix and a larger sample.

**STOP if:** ML arm is materially worse (point estimate below control by > 10% with CI excluding parity), opt-out > 3%, any serious trust/security/payout incident, or shelters decline to continue.

## 7. Guardrails (hard product rules, not model outputs)

- At most **one proactive nudge per supporter per day and four per week**.
- **Quiet mode** silences prompts immediately; no prompts for muted or opted-out donors.
- Suggested asks are bounded to **RM5–50**; the donor can always choose any amount or cancel.
- Every ask explains why and shows the expected-value table; every receipt shows gift, fee, net, care days and any overflow.
- **No card data stored** by PawFund; payment is via hosted gateway fields/redirect.
- Payouts only to **verified** shelters/rescuers; **human review** of anomalies and every new payout account.
- No use of sensitive personal attributes; no sale of donor data; deletion on request (PDPA).
- No ranking of pets is hidden from the shelter: shelters can see and override risk bands, and the score is labelled a prioritisation aid.

## 8. Data collected during the pilot

- **Events:** arm assignment, moment shown, suggested ask, expected values, amount chosen, checkout started/completed, fee method, top-up flag, PawPal opt-in, receipt ID, timestamp, hashed supporter ID, shelter/pet ID.
- **Ledger:** all gift, fee, net, allocation and payout records as in the demo, plus gateway transaction IDs.
- **Donor research:** optional 5-minute survey (why they gave or did not; perceived pressure; trust), with a small thank-you and no requirement to donate.
- **Shelter research:** short weekly check-in and end-of-pilot interview (time saved or added, payout reliability, whether featured pets got more interest).
- **Risk model:** listing fields already supplied by shelters, plus adoption outcomes at 100 days for calibration (with consent and only aggregated in public reporting).

## 9. Budget and team (8 weeks)

| Item | Estimate |
|---|---:|
| Hosting + inference (RM25.20/month × 3 months) | ~RM76 |
| Domain, SSL (covered by host) | RM0 |
| Payment gateway setup + per-transaction fees | Paid per gift (RM1.35 FPX), no fixed platform fee assumed |
| Design / translation (BM/English) and accessibility check | RM0–500 (volunteer or small grant) |
| Donor thank-you / research incentives | RM300–500 |
| **Total cash need** | **≈ RM400–1,100**, plus part-time founder/volunteer time and shelter staff time |

The pilot does not need a grant to run; a small CSR or PetFinder.my in-kind contribution (promotion, shelter introductions) is more valuable than cash.

## 10. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Gateway/KYC approval delays live giving | Start onboarding in week 0; sandbox proves UX and ledger meanwhile; shift live dates, keep 8-week learning window |
| Too few moments for a precise result | Recruit 1,000+ opted-in supporters and 3–5 shelters; add email digest prompts within the frequency cap; treat result as directional and extend if needed |
| Donors feel pressured by larger asks | RM5–50 bounds, transparent "why this ask", one-click override, quiet mode, opt-out, monitor complaints weekly |
| Simulator assumptions wrong | Pre-registered ITT A/B; no scale claim without live data; recalibrate policy on pilot outcomes |
| Payout mismatch or fraud | Verified accounts only, gateway-held funds, weekly reconciliation, human review, four-eyes on payout changes |
| Risk model misleads shelters | Show bands not guarantees, let shelters override, monitor calibration on new listings, publish limitations |
| Low shelter participation / manual work | Intake form takes under 2 minutes; CSV export and batch scoring; weekly office hours; simplify anything that adds friction |
| Privacy incident | Collect minimal data, hashed IDs, PDPA review, no card data, deletion on request, incident response contact |

## 11. After the pilot

- **If GO:** publish a short public report (funds raised, fees, payouts, lift estimate and CI, calibration, opt-out), recruit 10–20 shelters, enable optional Pro billing (RM39/month) and a named CSR hosting sponsor, and move to a permanent randomised holdout (e.g. 10% fixed-RM10 control) so the ML policy can be re-evaluated continuously with IPS/DR.
- **If ITERATE:** ship the highest-friction fix, extend the pilot, and keep the control arm.
- **If STOP:** publish what was learned, return or redirect any unspent sponsor funds, and leave the open-source MIT code and synthetic simulator available for others.

**Decision owner:** PawFund project lead, with input from participating shelters and PetFinder.my. The pre-registered analysis plan and gates above should be filed before week 3 live giving begins.
