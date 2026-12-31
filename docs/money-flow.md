# Money Flow — who pays, what is simulated, and how gifts reach shelters

This document answers the competition's money questions in one place: **who pays**, **how money reaches PetFinder.my, shelters and rescuers**, which parts are **simulated** in the demo, and what must be true before real money moves.

## 1. Short answer

- **Donors pay.** Each gift is a small amount (suggested RM5–50; sandbox accepts RM5–500) plus, optionally, a top-up that covers the payment-processing fee.
- **PawFund takes RM0 from gifts.** No commission, no platform fee on donations.
- **The payment provider takes the only mandatory cut** (FPX RM1.35 flat incl. SST for a typical gift; card ~1.94% under our illustrative assumption). If the donor ticks "add RM1.35 to cover the processing fee", the shelter receives the full gift amount; otherwise the shelter receives gift minus fee.
- **PetFinder.my is the distribution and trust partner**, not a payment intermediary in this design: it verifies shelters and rescuers, links to the PawFund campaign pages, and receives impact reports. Money never needs to pass through PetFinder.my's bank account.
- **Shelters/rescuers are paid out** from the licensed payment gateway to their verified bank accounts, with a ledger entry and receipt for every ringgit.
- **PawFund's running costs** (about RM25.20/month per 1,000 MAU) are sponsored during the pilot and afterwards covered by an optional shelter Pro subscription (target RM39/month) and CSR sponsorship — **never from gifts**.

## 2. The flow, step by step

```
  DONOR                    PAYMENT GATEWAY (licensed)              SHELTER / RESCUER
    │                                │                                    │
    │ 1. Gift RM20 (FPX/card)        │                                    │
    ├───────────────────────────────►│                                    │
    │ 2. Optional top-up RM1.35      │  3. Fee retained by gateway        │
    │    (covers the fee)            │     FPX: RM1.25 + 8% SST = RM1.35  │
    │                                │     Card: 1.8% + 8% SST            │
    │                                │                                    │
    │                                │ 4. Net settlement to verified      │
    │                                │    shelter/rescuer bank account    │
    │                                ├───────────────────────────────────►│
    │                                │                                    │
    │ 5. Receipt: gift, fee, net,    │  6. Ledger + payout record shown   │
    │    care days, overflow split   │     in Shelter Console (CSV)       │
    │◄───────────────────────────────┤                                    │
    │                                │                                    │
  PAWFUND: RM0 from gifts. Hosting/inference paid by sponsor / Pro / CSR.  │
```

In the browser demo, steps 1–4 are a **sandbox**: no gateway, no bank, no card fields, nothing leaves the browser. Steps 5–6 are fully implemented against `localStorage`, so the ledger, fee split, overflow, PawPal renewal and payout arithmetic are real and testable.

## 3. Fee maths (exact, as implemented)

`data.js → feeRules`: FPX flat RM1.25, SST 8%, card rate 1.8%, SST 8%.

| Case | Donor pays | Gateway fee | Shelter receives (net) |
|---|---:|---:|---:|
| RM20, FPX, no top-up | RM20.00 | RM1.35 | **RM18.65** |
| RM20, FPX, top-up on | RM21.35 | RM1.35 | **RM20.00** |
| RM20, card, no top-up | RM20.00 | RM0.39 | **RM19.61** |
| RM50, FPX, no top-up | RM50.00 | RM1.35 | **RM48.65** |
| RM5, FPX, no top-up | RM5.00 | RM1.35 | **RM3.65** |

- The top-up is **unchecked by default** for new givers so the headline gift is honest; the app shows the exact fee before the donor confirms.
- Fees are split across overflow allocations in proportion to the gift amount, with the last allocation absorbing rounding, so the sum of per-pet net always equals the receipt net.
- The notebook's evaluation of the ask policy uses a blended 80% FPX / 20% card assumption (`net(a) = a − (0.80 × 1.35 + 0.20 × 0.01944a)`) because a real donor population will mix methods. The product computes fees on the method the donor actually chooses.
- **RM5 by FPX is fee-heavy** (RM1.35 on RM5 = 27%). The policy learns this: in the synthetic evaluation its average chosen ask is RM18.9, and it rarely chooses RM5. This is also why small flat-fee payment rails matter for micro-gifts.

## 4. Allocation: what happens when a gift is bigger than the need

Implemented in `planAllocation(petId, amount)` and `processDonation(...)` in `app/js/app.js`:

1. **Primary campaign:** fill the chosen pet's remaining goal first.
2. **Same-shelter overflow:** any remainder goes to the highest-priority open campaign (`priorityQueue`: overlooked risk desc, then days waiting desc) **in the same shelter**, so donor intent stays with that shelter.
3. **Global overflow:** if that shelter has no open room, the remainder goes to the highest-priority open campaign across all shelters.
4. **Fully funded fallback:** if every open campaign is funded, the remainder is parked on the target's shelter care fund, recorded on the target campaign, and the receipt marks the overflow.
5. **Receipt:** shows every split (`RM10 to Ciku`, `RM10 overflow to Mimi`), plus the fee, net and care days (at RM5 per care day).
6. **Cap:** sandbox gifts are accepted from RM5 to RM500; a single gift cannot overflow more than 40 campaigns.

PawPal (monthly recurring) uses the same path: `runPawPalRenewal` checks the persona's active PawPal, retargets to the same shelter's next open campaign if the chosen pet is adopted or funded, then calls `processDonation` with `source: pawpal`. In production this would be a scheduled charge on the gateway's recurring API with the same allocation rules.

## 5. Payouts and ledger in the demo

- **Ledger:** every gift is an entry with receipt number, donor display name, pet, shelter, amount, method, top-up flag, fee, net, PawPal flag, moment type, timestamp and whether it came from seed data or a live demo action.
- **Payout:** the Shelter Console's "sandbox payout" moves the shelter's available balance (`net − paid`) to zero and adds a payout record (amount, sandbox bank label, note, timestamp). It is a simulation of the real settlement step.
- **Reconciliation:** `shelterStats` / `overallStats` compute raised, net, paid and available from the ledger, so the demo can never show money that is not backed by an entry.
- **Export:** the ledger downloads as CSV for a shelter's bookkeeping.
- **Reset demo** restores the seed state; nothing is persisted outside the browser.

## 6. Production design (what a real launch needs)

The prototype is deliberately a sandbox. A production launch should keep the same flow and add:

1. **Payment gateway agreement** with a Malaysian provider (FPX + cards; e.g. a licensed PSP) that supports **split payments or scheduled payouts** to sub-merchants, or a platform account with a separate payout ledger.
2. **KYC / verification** of each shelter and rescuer (registration number or NGO status, bank account verification, beneficial owner check), reviewed by PetFinder.my and PawFund before a payout account is enabled.
3. **Funds handling:** donations are collected for a specific verified shelter. PawFund never holds gift funds in its own operating account; if a PSP requires a platform balance, gifts sit in a segregated/client account and are paid out on a fixed schedule (for example weekly or on request after the campaign closes).
4. **Receipts and records:** sequential receipt numbers, 7-year ledger retention, monthly shelter statements, donation summaries for corporate sponsors, and a public impact page (total raised, total paid out, fees).
5. **Refunds and disputes:** gateway refund path to the original payment method; PawFund absorbs nothing because it takes no cut, so refunds reduce the shelter allocation. Chargebacks are reviewed by a human before any payout clawback.
6. **Anti-fraud and anomalies:** velocity limits, duplicate-card/device checks at the gateway, paid-out only to verified bank accounts, human review of unusual ledger entries, and no card data ever touching PawFund's front end (hosted fields / redirect).
7. **PawPal:** monthly recurring charge authorised by the donor at checkout, one reminder before each charge, cancel anytime, and a retry + grace policy. Suggested amount comes from the policy; the donor can change it.
8. **Data protection:** Malaysia's PDPA. Collect only what is needed (display name, email for receipts, payment token at the gateway). No sensitive attributes, no sale of donor data, deletion on request.
9. **PetFinder.my role:** distribution and trust partner. It surfaces PawFund at the point of pet discovery, verifies listed shelters and rescuers, and receives impact reports. Money goes gateway → verified shelter/rescuer directly, which keeps PetFinder.my out of payment licensing and reconciliation.

## 7. Sponsor and fee-coverage mechanisms

| Mechanism | Who pays | What it covers | Status in demo |
|---|---|---|---|
| **Donor fee top-up** | Donor (optional, unchecked by default) | The gateway fee on that gift so the shelter gets 100% of the gift | Implemented; shows in checkout, receipt and ledger |
| **Pilot sponsor / founder** | PawFund / CSR sponsor | Hosting + inference (~RM25.20/month per 1,000 MAU) | Described in Money page; not simulated as a ledger entry |
| **Shelter Pro** | Shelter (optional, target RM39/month) | Batch CSV scoring, saved exports, multi-user access; surplus covers hosting | Batch-scoring preview implemented; billing is a preview only |
| **CSR / foundation grant** | Corporate or foundation | Hosting for the public app and pilot support | Described in pilot plan |
| **Fee sponsorship fund** (optional) | Sponsor | Covers fees on RM5–10 micro-gifts for shelters that want full receipt on every gift | Suggested in docs; not implemented in demo |

No sponsor gets influence over risk rankings, asks or which pets are featured. Sponsored hosting is a line item on the public Money page, not a cut of gifts.

## 8. What is real vs simulated (disclosure)

| Item | In this prototype |
|---|---|
| Risk model, next-ask policy, fees, allocation, ledger, receipts, payout arithmetic | **Real code**, tested and reproducible |
| Model training data | Real PetFinder.my starter dataset for the risk model; **synthetic** donor log for the ask policy |
| Pets, shelters, supporters, gifts, payouts | **Synthetic demo state** (labelled in the app) |
| Checkout, PawPal renewal, bank payout | **Simulated** in browser storage; no real money moves, no card data is collected |
| Live PetFinder.my integration | None; the app never calls PetFinder.my |

## 9. Questions a judge may ask

**Why would a donor use this instead of giving directly?** Small, specific, low-effort moments (a cuddle, a quiz, a favourite) plus a transparent receipt make it easy to give RM10–20 to a pet that would otherwise be overlooked; the risk model chooses who needs it first.

**What stops PawFund from taking a cut later?** Nothing in code can stop a future operator, which is why the RM0 cut, sponsor/Pro funding and the public ledger are stated commitments and the code is MIT. A production version should publish audited payout totals monthly.

**How does PetFinder.my benefit?** Higher completion of long-stay adoptions through funded care, a new donation channel with no payment or cost burden to PetFinder.my, a public data-science showcase, and monthly impact reports. Its cost in this design is promotion and shelter verification, not hosting or payment licensing.

**What if a campaign is fully funded?** New gifts overflow to the next-priority pet at the same shelter first, then globally, with the split shown on the receipt — so money is never stuck or over-credited.
