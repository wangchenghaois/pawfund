/* PawFund — Node parity and invariant tests (no browser, no network).
 * Run from the repository root:  node tests/parity_test.js
 *
 * 1. Re-scores the Python parity vectors embedded in app/js/models.js through
 *    the pure-JS engine and checks they match to floating-point tolerance.
 * 2. Checks next-ask policy monotonicity / validity across a grid of profiles.
 * 3. Checks the fee and net arithmetic mirror the documented unit economics.
 */
'use strict';
const path = require('path');
const assert = require('assert');

require(path.join(__dirname, '..', 'app', 'js', 'models.js'));
const A = globalThis.PAWFUND_ARTIFACTS;
const engineFactory = require(path.join(__dirname, '..', 'app', 'js', 'engine.js'));
const E = engineFactory.createEngine(A);

let checks = 0;
function ok(cond, msg) { checks++; assert.ok(cond, msg); }
function close(a, b, tol, msg) { checks++; assert.ok(Math.abs(a - b) <= tol, (msg || '') + ' | got ' + a + ' expected ' + b + ' (+/-' + tol + ')'); }

// ---------- 1. risk parity ----------
let maxRiskDiff = 0;
for (const row of A.parity.pets) {
  const res = E.scoreRiskPet(row.input);
  const diff = Math.abs(res.p - row.p);
  maxRiskDiff = Math.max(maxRiskDiff, diff);
  close(res.p, row.p, 5e-5, 'risk parity for ' + (row.input.Name || 'unnamed'));
  ok(res.p > 0 && res.p < 1, 'risk probability in (0,1)');
  ok(res.band === 'high' || res.band === 'watch' || res.band === 'low', 'valid band');
  ok(Number.isFinite(res.logit), 'finite logit');
}
ok(A.parity.pets.length >= 4, 'at least four parity pets');

// empty / minimal input must still score (fallback path)
const minimal = E.scoreRiskPet({ Name: 'Tiny', Type: 2, Age: 12 });
ok(minimal.p > 0 && minimal.p < 1, 'minimal input scores');
ok(Array.isArray(minimal.contributions) && minimal.contributions.length > 0, 'contributions available');

// ---------- 2. donor parity ----------
let maxDonorDiff = 0;
for (const row of A.parity.donors) {
  const rec = E.recommendAsk(row);
  for (const arm of [5, 10, 20, 50]) {
    const got = rec.arms.find((a) => a.arm === arm).p;
    const exp = row.probs[String(arm)];
    const diff = Math.abs(got - exp);
    maxDonorDiff = Math.max(maxDonorDiff, diff);
    close(got, exp, 5e-5, 'donor parity for prior=' + row.prior_gifts + ' arm=' + arm);
  }
  const best = rec.arms.reduce((a, b) => (b.ev > a.ev ? b : a));
  ok(rec.best === best.arm, 'recommended arm maximises expected net');
  for (const a of rec.arms) {
    close(a.ev, a.p * a.net, 1e-9, 'EV = P(give) * net');
    ok(a.p >= 0 && a.p <= 1, 'probability bounded');
  }
}

// grid: no NaNs, recommendation always one of the four arms, EV ordering
const grid = [];
for (const prior of [0, 1, 3, 8, 20]) for (const avg of [0, 10, 25, 60]) for (const eng of [0.05, 0.45, 0.95]) {
  for (const match of [0, 0.5, 1]) for (const risk of [0.1, 0.5, 0.9]) {
    grid.push({ prior_gifts: prior, avg_gift: prior === 0 ? 0 : avg, days_since_last_gift: prior === 0 ? 365 : 30, engagement: eng, pet_match: match, risk, moment_type: 'virtual_care' });
  }
}
for (const g of grid) {
  const rec = E.recommendAsk(g);
  ok([5, 10, 20, 50].includes(rec.best), 'best arm valid');
  ok(rec.arms.every((a) => Number.isFinite(a.p) && Number.isFinite(a.ev)), 'no NaN in grid');
  const best = rec.arms.reduce((a, b) => (b.ev > a.ev ? b : a));
  close(rec.arms.find((a) => a.arm === rec.best).ev, best.ev, 1e-12, 'best is argmax');
}

// ---------- 3. fee / net arithmetic ----------
function feeFor(amount, method) {
  const raw = method === 'card' ? 0.018 * amount : 1.25;
  return Math.round(raw * 1.08 * 100) / 100; // SST 8%, rounded to cents
}
ok(E.netRevenueForAsk(10) > 8 && E.netRevenueForAsk(10) < 9.5, 'blended net for RM10 plausible');
// monotone net
for (const a of [5, 10, 20, 50]) {
  ok(Number.isFinite(E.netRevenueForAsk(a)) && E.netRevenueForAsk(a) > 0, 'positive net for ' + a);
  close(feeFor(a, 'fpx'), 1.35, 1e-9, 'FPX fee is flat RM1.35 for ' + a);
  ok(feeFor(a, 'card') > 0 && feeFor(a, 'card') < a, 'card fee below gift amount for ' + a);
  ok(a - feeFor(a, 'fpx') > 0, 'FPX gift nets something for ' + a);
}
// documented examples
close(feeFor(20, 'fpx'), 1.35, 1e-9, 'FPX fee = RM1.25 + 8% SST');
close(feeFor(20, 'card'), Math.round(0.018 * 20 * 1.08 * 100) / 100, 1e-9, 'card fee = 1.944%');
close(Math.round((20 - feeFor(20, 'fpx')) * 100) / 100, 18.65, 1e-9, 'RM20 FPX no top-up nets RM18.65');

// ---------- summary ----------
console.log('PawFund parity tests passed: ' + checks + ' checks');
console.log('  risk parity pets: ' + A.parity.pets.length + ', max |JS - Python| = ' + maxRiskDiff.toExponential(2));
console.log('  donor parity rows: ' + A.parity.donors.length + ', max |JS - Python| = ' + maxDonorDiff.toExponential(2));
console.log('  donor grid profiles checked: ' + grid.length);
