/* PawFund — Model Lab: overlooked-risk model card, calibration, capacity, drivers, error analysis,
 * next-ask policy OPE, sensitivity and an interactive expected-value simulator. */
(function () {
  'use strict';
  const PF = window.PawFund;
  const {
    A, E, IC, state, esc, rm, rm0, pct, $, $$, petArt, BAND_LABEL
  } = PF;

  const riskMeta = A.risk.metadata;
  const donorMeta = A.donor.metadata;
  const riskMetrics = riskMeta.metrics;
  let sim = null;

  // ---------- charts ----------
  function calibrationSvg() {
    const dec = (riskMeta.calibration && riskMeta.calibration.deciles) || [];
    const W = 540, H = 320, padL = 56, padR = 20, padT = 20, padB = 46;
    const pw = W - padL - padR, ph = H - padT - padB;
    const max = 0.75;
    const x = (v) => padL + (v / max) * pw;
    const y = (v) => padT + ph - (v / max) * ph;
    let g = '';
    for (let v = 0; v <= 0.7501; v += 0.15) {
      const yy = y(v), xx = x(v);
      g += '<line x1="' + padL + '" y1="' + yy + '" x2="' + (W - padR) + '" y2="' + yy + '" stroke="rgba(23,51,45,.1)" stroke-width="1"/>';
      g += '<text x="' + (padL - 8) + '" y="' + (yy + 4) + '" text-anchor="end" font-size="10.5" fill="#6D7F79">' + Math.round(v * 100) + '%</text>';
      g += '<text x="' + xx + '" y="' + (H - padB + 18) + '" text-anchor="middle" font-size="10.5" fill="#6D7F79">' + Math.round(v * 100) + '%</text>';
      g += '<line x1="' + xx + '" y1="' + padT + '" x2="' + xx + '" y2="' + (H - padB) + '" stroke="rgba(23,51,45,.05)" stroke-width="1"/>';
    }
    g += '<line x1="' + x(0) + '" y1="' + y(0) + '" x2="' + x(max) + '" y2="' + y(max) + '" stroke="#8FB9A8" stroke-width="2" stroke-dasharray="6 6"/>';
    const pts = dec.map((d) => ({ px: x(d.Predicted), py: y(d.Observed), gx: x(d.Predicted), gy: y(d.Predicted), pred: d.Predicted, obs: d.Observed, n: d.Pets }));
    g += pts.map((p) => '<line x1="' + p.gx.toFixed(1) + '" y1="' + p.gy.toFixed(1) + '" x2="' + p.px.toFixed(1) + '" y2="' + p.py.toFixed(1) + '" stroke="#EF6C4D" stroke-width="2.4" opacity=".55"/>').join('');
    g += '<polyline points="' + pts.map((p) => p.px.toFixed(1) + ',' + p.py.toFixed(1)).join(' ') + '" fill="none" stroke="#1F6F5C" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>';
    g += pts.map((p) => '<g><circle cx="' + p.px.toFixed(1) + '" cy="' + p.py.toFixed(1) + '" r="4.6" fill="#1F6F5C" stroke="#FFFDF8" stroke-width="2"/><title>Predicted ' + (p.pred * 100).toFixed(1) + '%, observed ' + (p.obs * 100).toFixed(1) + '% (' + p.n + ' pets)</title></g>').join('');
    g += '<circle cx="' + (W - 156) + '" cy="' + (padT + 2) + '" r="4.5" fill="#1F6F5C"/><text x="' + (W - 146) + '" y="' + (padT + 6) + '" font-size="10.5" fill="#4A615A">Observed rate</text>';
    g += '<line x1="' + (W - 166) + '" y1="' + (padT + 20) + '" x2="' + (W - 150) + '" y2="' + (padT + 20) + '" stroke="#8FB9A8" stroke-width="2" stroke-dasharray="5 4"/><text x="' + (W - 146) + '" y="' + (padT + 24) + '" font-size="10.5" fill="#4A615A">Perfect calibration</text>';
    g += '<text x="' + (padL + pw / 2) + '" y="' + (H - 6) + '" text-anchor="middle" font-size="11" fill="#4A615A" font-weight="600">Predicted risk (decile mean)</text>';
    g += '<text x="14" y="' + (padT + ph / 2) + '" text-anchor="middle" font-size="11" fill="#4A615A" font-weight="600" transform="rotate(-90 14 ' + (padT + ph / 2) + ')">Observed long-stay rate</text>';
    return '<svg class="chart-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Calibration chart: observed long-stay rate against predicted risk by decile">' + g + '</svg>';
  }

  // ---------- simulator ----------
  function simFromPersona(p) {
    const match = p.pet_pref === 'both' ? 1 : (p.id === 'daniel' || p.id === 'sofia' ? 1 : 0.5);
    return {
      personaId: p.id, prior_gifts: Number(p.prior_gifts) || 0, avg_gift: Number(p.avg_gift) || 0,
      days_since_last_gift: Number(p.days_since_last_gift) || 0, engagement: Number(p.engagement) || 0.4,
      pet_match: match, risk: 0.8, moment_type: 'virtual_care'
    };
  }
  function ensureSim() {
    const p = PF.currentPersona();
    if (!sim || sim.personaId !== p.id) sim = simFromPersona(p);
    return sim;
  }
  function readSim() {
    const num = (id, fallback) => { const el = document.getElementById(id); const v = el ? Number(el.value) : NaN; return Number.isFinite(v) ? v : fallback; };
    const val = (id, fallback) => { const el = document.getElementById(id); return el ? el.value : fallback; };
    let prior = Math.round(num('simPrior', 0));
    let avg = Math.round(num('simAvg', 0));
    if (prior === 0) avg = 0;
    const s = {
      personaId: (sim && sim.personaId) || PF.currentPersona().id,
      prior_gifts: prior, avg_gift: avg,
      days_since_last_gift: Math.round(num('simDays', 30)), engagement: Number(num('simEng', 0.4).toFixed(2)),
      pet_match: Number(val('simMatch', '1')), risk: Number(num('simRisk', 0.8).toFixed(2)),
      moment_type: val('simMoment', 'virtual_care')
    };
    sim = s;
    return s;
  }
  function updateSimOutputs() {
    const outputs = [['simPriorOut', (v) => v + (Number(v) === 1 ? ' gift' : ' gifts')], ['simAvgOut', (v) => 'RM' + v], ['simDaysOut', (v) => Number(v) === 0 ? 'today' : v + ' days ago'], ['simEngOut', (v) => Number(v).toFixed(2)], ['simRiskOut', (v) => (Number(v) * 100).toFixed(0) + '%']];
    for (const [id, fmt] of outputs) {
      const el = document.getElementById(id);
      const src = document.getElementById(id.replace('Out', '').replace('simPrior', 'simPrior').replace('simAvg', 'simAvg').replace('simDays', 'simDays').replace('simEng', 'simEng').replace('simRisk', 'simRisk'));
      const input = id === 'simPriorOut' ? document.getElementById('simPrior') : id === 'simAvgOut' ? document.getElementById('simAvg') : id === 'simDaysOut' ? document.getElementById('simDays') : id === 'simEngOut' ? document.getElementById('simEng') : document.getElementById('simRisk');
      if (el && input) el.textContent = fmt(input.value);
    }
    const prior = Number((document.getElementById('simPrior') || {}).value || 0);
    const avg = document.getElementById('simAvg');
    if (avg) {
      avg.disabled = prior === 0;
      if (prior === 0) avg.value = '0';
      const wrap = document.getElementById('simAvgWrap'); if (wrap) wrap.style.opacity = prior === 0 ? '.45' : '1';
    }
  }
  function simResultHtml(s) {
    const rec = E.recommendAsk(s);
    const best = rec.bestRow;
    const maxEv = Math.max.apply(null, rec.arms.map((a) => a.ev).concat([0.0001]));
    const arm10 = rec.arms.find((a) => a.arm === 10) || rec.arms[0];
    const arm20 = rec.arms.find((a) => a.arm === 20) || rec.arms[0];
    const cards = rec.arms.map((a) =>
      '<div class="arm-card' + (a.arm === best.arm ? ' best' : '') + '"><div class="ac-amount">' + rm0(a.arm) + (a.arm === best.arm ? ' · best' : '') + '</div><div class="ac-ev">' + rm(a.ev) + '</div><div class="ac-small">' + pct(a.p, 1) + ' chance · net ' + rm(a.net) + '</div><div class="mini-ev-bar"><i style="width:' + (a.ev / maxEv * 100).toFixed(0) + '%"></i></div></div>'
    ).join('');
    return '<div class="sr-label">Recommended next ask for this profile</div>' +
      '<div class="sim-best-line"><span class="sim-best-amount">' + rm0(best.arm) + '</span><span class="sim-best-copy">Highest expected net: <strong>' + rm(best.ev) + '</strong> per moment. P(give) is ' + pct(best.p, 1) + '; if they give, the shelter nets ' + rm(best.net) + ' after typical fees.</span></div>' +
      '<div class="arm-cards">' + cards + '</div>' +
      '<div class="sim-compare">At this profile the policy earns <b>' + rm(best.ev) + '</b> expected net per moment, versus <b>' + rm(arm10.ev) + '</b> at always-RM10 and <b>' + rm(arm20.ev) + '</b> at always-RM20. Expected net = P(give) × net after the 80% FPX / 20% card fee mix.</div>';
  }
  function refreshSim(opts) {
    if (opts && opts.fromPersona) {
      const id = opts.fromPersona;
      const p = PF.personaById(id);
      if (p) {
        const ns = simFromPersona(p);
        const set = (eid, val) => { const el = document.getElementById(eid); if (el) el.value = val; };
        set('simPrior', ns.prior_gifts); set('simAvg', ns.avg_gift); set('simDays', ns.days_since_last_gift);
        set('simEng', ns.engagement); set('simMatch', String(ns.pet_match)); set('simRisk', ns.risk); set('simMoment', ns.moment_type);
        sim = ns;
      }
    }
    updateSimOutputs();
    const s = readSim();
    const out = document.getElementById('simResult');
    if (out) out.innerHTML = simResultHtml(s);
    $$('.sim-persona-btn').forEach((b) => b.classList.toggle('active', b.getAttribute('data-persona') === s.personaId));
  }
  function bindLab() {
    const root = document.getElementById('simForm');
    if (root) {
      root.addEventListener('input', () => refreshSim());
      root.addEventListener('change', () => refreshSim());
    }
    refreshSim();
  }

  function simFormHtml(s) {
    const persona = PF.personaById(s.personaId) || PF.currentPersona();
    const buttons = state().supporters.map((p) => '<button type="button" class="chip-btn sim-persona-btn' + (p.id === s.personaId ? ' active' : '') + '" data-lab="sim-persona" data-persona="' + esc(p.id) + '">' + esc(p.name) + '</button>').join('');
    const momentOpts = [['virtual_care', 'Virtual care'], ['quiz', 'Pet quiz'], ['share', 'Shared story'], ['favorite', 'Favourite']].map(([v, l]) => '<option value="' + v + '"' + (s.moment_type === v ? ' selected' : '') + '>' + l + '</option>').join('');
    const matchOpts = [[0, '0 · no match'], [0.5, '0.5 · unsure / partial'], [1, '1 · matches preference']].map(([v, l]) => '<option value="' + v + '"' + (Number(s.pet_match) === v ? ' selected' : '') + '>' + l + '</option>').join('');
    return '<form class="sim-form" id="simForm" novalidate>' +
      '<div><div class="sc-top" style="font-size:10px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted);font-weight:800;margin-bottom:5px">Start from a synthetic profile</div><div class="filter-row" style="margin-bottom:0">' + buttons + '</div></div>' +
      '<div class="sim-control"><div class="sc-top"><label for="simPrior">Prior gifts</label><output id="simPriorOut" for="simPrior">' + s.prior_gifts + ' gifts</output></div><input type="range" id="simPrior" min="0" max="25" step="1" value="' + s.prior_gifts + '"><div class="sc-hint">Giving history is the strongest predictor; 0 means a first-time supporter.</div></div>' +
      '<div class="sim-control" id="simAvgWrap"><div class="sc-top"><label for="simAvg">Average past gift</label><output id="simAvgOut" for="simAvg">RM' + s.avg_gift + '</output></div><input type="range" id="simAvg" min="0" max="100" step="5" value="' + s.avg_gift + '"><div class="sc-hint">Ignored automatically when prior gifts = 0 (first-time giver).</div></div>' +
      '<div class="sim-control"><div class="sc-top"><label for="simDays">Days since last gift</label><output id="simDaysOut" for="simDays">' + s.days_since_last_gift + ' days ago</output></div><input type="range" id="simDays" min="0" max="365" step="5" value="' + s.days_since_last_gift + '"><div class="sc-hint">Recency: 365 = never / lapsed for a year.</div></div>' +
      '<div class="sim-control"><div class="sc-top"><label for="simEng">Engagement</label><output id="simEngOut" for="simEng">' + Number(s.engagement).toFixed(2) + '</output></div><input type="range" id="simEng" min="0.05" max="0.95" step="0.05" value="' + s.engagement + '"><div class="sc-hint">How often this supporter opens, shares or completes care moments.</div></div>' +
      '<div class="sim-control"><div class="sc-top"><label for="simRisk">Pet priority score</label><output id="simRiskOut" for="simRisk">' + Math.round(s.risk * 100) + '%</output></div><input type="range" id="simRisk" min="0.05" max="0.95" step="0.05" value="' + s.risk + '"><div class="sc-hint">The overlooked-risk model output for the pet in the care moment.</div></div>' +
      '<div class="two-col two-col-even" style="gap:10px"><div class="sim-control"><label for="simMatch" style="font-size:12.5px;font-weight:650">Pet matches preference</label><select id="simMatch">' + matchOpts + '</select></div><div class="sim-control"><label for="simMoment" style="font-size:12.5px;font-weight:650">Care moment</label><select id="simMoment">' + momentOpts + '</select></div></div>' +
      '<div class="fine">Currently starting from ' + esc(persona.name) + '’s synthetic profile. Nothing here is personal data; move any slider to test how the recommendation changes.</div>' +
    '</form>';
  }

  // ---------- page ----------
  function renderLab() {
    const s = ensureSim();
    const metrics = riskMetrics;
    const driverList = riskMeta.drivers || [];
    const maxCoef = Math.max.apply(null, driverList.map((d) => Math.abs(d.Coefficient)).concat([0.001]));
    const posDrivers = driverList.filter((d) => d.Coefficient > 0);
    const negDrivers = driverList.filter((d) => d.Coefficient < 0);
    const dRow = (d) => '<div class="driver-item"><div class="driver-row"><span>' + esc(d.Feature) + '</span><b>' + (d.Coefficient > 0 ? '+' : '−') + Math.abs(d.Coefficient).toFixed(2) + '</b></div><div class="driver-bar' + (d.Coefficient < 0 ? ' neg' : '') + '"><i style="width:' + (Math.abs(d.Coefficient) / maxCoef * 100).toFixed(0) + '%"></i></div></div>';
    const textDrivers = (riskMeta.text_drivers || []).slice(0, 8);
    const compar = (A.meta && A.meta.model_comparison) || [];
    const compRows = compar.map((m) => '<tr class="' + (/final/i.test(m.Model) ? 'highlight-row' : '') + '"><td><strong>' + esc(m.Model) + '</strong></td><td class="num mono">' + Number(m['ROC-AUC']).toFixed(4) + '</td><td class="num mono">' + Number(m['PR-AUC']).toFixed(4) + '</td><td class="num mono">' + Number(m.Brier).toFixed(4) + '</td><td class="num mono">' + Number(m['ECE (10 bins)']).toFixed(4) + '</td><td class="num mono">' + (m['Fit time (s)'] === null || m['Fit time (s)'] === undefined ? '—' : Number(m['Fit time (s)']).toFixed(1) + 's') + '</td></tr>').join('');
    const capRows = (riskMeta.capacity || []).map((c) => '<tr class="' + (c['Review capacity'] === 'Top 20%' ? 'highlight-row' : '') + '"><td><strong>' + esc(c['Review capacity']) + '</strong></td><td class="num mono">' + Number(c['Review cutoff (risk)']).toFixed(3) + '</td><td class="num mono">' + pct(c.Precision, 1) + '</td><td class="num mono">' + pct(c.Recall, 1) + '</td><td class="num mono">' + Number(c['Lift vs base rate']).toFixed(2) + '×</td></tr>').join('');
    const errRows = (riskMeta.error_analysis || []).map((r) => '<tr><td><span class="badge badge-neutral">' + esc(r.Slice) + '</span></td><td><strong>' + esc(r.Group) + '</strong></td><td class="num mono">' + esc(r.Pets) + '</td><td class="num mono">' + pct(r['Actual rate'], 1) + '</td><td class="num mono">' + pct(r.Predicted, 1) + '</td><td class="num mono">' + (r.Gap >= 0 ? '+' : '−') + Math.abs(r.Gap * 100).toFixed(1) + ' pp</td><td class="num mono">' + Number(r['ROC-AUC']).toFixed(3) + '</td></tr>').join('');
    const policyRows = (donorMeta.policy_table || []).map((r) => '<tr class="' + (/PawFund ML/.test(r.Policy) ? 'highlight-row' : '') + '"><td><strong>' + esc(r.Policy) + '</strong></td><td class="num mono">' + rm(r['True net / moment']) + '</td><td class="num mono">' + rm(r['DR estimate']) + '</td><td class="num mono">' + rm(r['DR 95% CI low']) + ' – ' + rm(r['DR 95% CI high']) + '</td><td class="num mono">' + rm(r['IPS estimate']) + '</td><td class="num mono">' + rm(r['Direct estimate']) + '</td><td class="num mono">' + (r['Lift vs RM10 (true)'] > 0 ? '+' : '') + rm(r['Lift vs RM10 (true)']) + '</td></tr>').join('');
    const sensRows = (donorMeta.sensitivity || []).map((r) => '<tr><td><strong>' + esc(r.Scenario) + '</strong></td><td class="num mono">' + pct(r['Logged conversion'], 2) + '</td><td class="num mono">' + rm(r['Always RM10']) + '</td><td class="num mono">' + rm(r['Always RM20']) + '</td><td class="num mono"><strong>' + rm(r['PawFund ML']) + '</strong></td><td class="num mono">' + (r['ML vs RM10'] > 0 ? '+' : '') + rm(r['ML vs RM10']) + '</td><td class="num mono">' + (r['ML vs RM20'] > 0 ? '+' : '') + rm(r['ML vs RM20']) + '</td><td class="num mono">' + rm(r['Avg chosen ask']) + '</td></tr>').join('');
    const conv = donorMeta.conversion_metrics || {};
    const mlPolicy = (donorMeta.policy_table || []).find((r) => /PawFund ML/.test(r.Policy)) || {};

    return '<section class="page-head"><div class="page-head-row"><div><span class="kicker">Evidence, not vibes</span><h1>Model Lab</h1><p>Two small, explainable models do the work: one finds pets likely to be overlooked, the other suggests a gift size that respects each supporter. Both run in your browser from exported weights. Here is the validation, calibration, sensitivity analysis and every assumption behind them.</p></div></div>' +
      '<div class="trust-row" style="margin-top:16px"><span>' + IC.check + ' Real PetFinder.my starter data (14,993 rows)</span><span>' + IC.check + ' 5-fold GroupKFold by rescuer</span><span>' + IC.check + ' JS ↔ Python parity verified</span><span>' + IC.check + ' No server inference: RM0 marginal cost</span></div>' +
    '</section>' +
    '<div class="lab-section">' +
      // Risk model
      '<div class="panel"><div class="panel-head"><div><span class="kicker no-line">Model 1 · Overlooked risk</span><h2 style="font-family:var(--font-display);font-size:30px;margin-top:4px">Which pets are most likely to still be waiting after 100 days?</h2><p>Binary target: <span class="mono">AdoptionSpeed == 4</span> (not adopted within 100 days). Trained on ' + Number(riskMeta.training_rows).toLocaleString('en-MY') + ' listings from ' + Number(riskMeta.rescuers).toLocaleString('en-MY') + ' rescuers. ' + esc(riskMeta.validation) + '.</p></div></div>' +
        '<div class="metric-grid">' +
          '<div class="metric-card accent"><div class="m-label">ROC-AUC</div><div class="m-value">' + Number(metrics['ROC-AUC']).toFixed(3) + '</div><div class="m-sub">out-of-fold, final logistic + TF-IDF</div></div>' +
          '<div class="metric-card"><div class="m-label">PR-AUC</div><div class="m-value">' + Number(metrics['PR-AUC']).toFixed(3) + '</div><div class="m-sub">base rate 0.264 · 2.05× lift</div></div>' +
          '<div class="metric-card"><div class="m-label">Brier</div><div class="m-value">' + Number(metrics.Brier).toFixed(3) + '</div><div class="m-sub">prevalence baseline 0.202</div></div>' +
          '<div class="metric-card"><div class="m-label">Log loss</div><div class="m-value">' + Number(metrics['Log loss']).toFixed(3) + '</div><div class="m-sub">baseline 0.594</div></div>' +
          '<div class="metric-card"><div class="m-label">Calibration error</div><div class="m-value">' + Number(metrics['ECE (10 bins)'] * 100).toFixed(1) + '%</div><div class="m-sub">10-bin ECE · probabilities usable as risk</div></div>' +
        '</div>' +
        '<div class="two-col">' +
          '<div><div class="detail-section-title" style="margin-top:0">Model comparison</div><div class="table-wrap"><table><thead><tr><th>Model</th><th class="num">ROC-AUC</th><th class="num">PR-AUC</th><th class="num">Brier</th><th class="num">ECE</th><th class="num">Fit</th></tr></thead><tbody>' + compRows + '</tbody></table></div>' +
            '<div class="callout mt-16" style="font-size:12.5px"><strong>Why deploy logistic + TF-IDF rather than the blend?</strong> The 70/30 blend with a boosted-tree benchmark edges AUC up to 0.757, but adds a second model and little practical gain. The single sparse logistic model is within 0.005 AUC, better calibrated than the tree benchmark, exports to ~400 KB of JSON and runs offline in milliseconds. Simplicity is a feature when shelters and donors need to trust and audit it.</div>' +
            '<div class="detail-section-title">Error analysis by slice</div><details class="fold error-details" style="margin-top:0"><summary><span>Calibration and ranking across species, age, health and photo-count slices</span></summary><div class="fold-body"><div class="table-wrap"><table><thead><tr><th>Slice</th><th>Group</th><th class="num">Pets</th><th class="num">Actual</th><th class="num">Predicted</th><th class="num">Gap</th><th class="num">AUC</th></tr></thead><tbody>' + errRows + '</tbody></table></div><p class="fine mt-12">Gap = predicted minus actual long-stay rate. Positive gaps mean the model slightly over-estimates long-stay risk for that slice. The biggest gaps are small and no slice is systematically under-prioritised; per-slice AUCs stay in a narrow band. This is a fairness check, not a guarantee — see limitations.</p></div></details>' +
          '</div>' +
          '<div><div class="detail-section-title" style="margin-top:0">Calibration by decile</div><div class="panel" style="padding:14px;box-shadow:none;background:var(--cream)">' + calibrationSvg() + '<p class="fine" style="margin-top:6px">Each point is one tenth of the out-of-fold pets. Points sitting on the dashed diagonal mean a predicted 40% risk really does correspond to roughly 40% long stays. Brier ' + Number(metrics.Brier).toFixed(3) + ', ECE ' + (metrics['ECE (10 bins)'] * 100).toFixed(1) + '%.</p></div>' +
            '<div class="detail-section-title">Review capacity</div><div class="table-wrap"><table><thead><tr><th>Review capacity</th><th class="num">Cutoff</th><th class="num">Precision</th><th class="num">Recall</th><th class="num">Lift</th></tr></thead><tbody>' + capRows + '</tbody></table></div>' +
            '<p class="fine mt-8">If a shelter can only review or boost the top 20% of listings, the queue catches <strong>41.6%</strong> of pets that go on to wait &gt;100 days (precision 58.2%, lift 2.08× over the 26.4% base rate). The top 10% catches 23.2% at 64.8% precision.</p>' +
          '</div>' +
        '</div>' +
        '<div class="two-col mt-20" style="align-items:start">' +
          '<div><div class="detail-section-title" style="margin-top:0">Strongest coefficients</div><div class="driver-cols"><div><h4>Associated with higher risk</h4>' + posDrivers.map(dRow).join('') + '</div><div><h4>Associated with lower risk</h4>' + negDrivers.map(dRow).join('') + '</div></div>' +
            '<p class="fine mt-8">Coefficients from the deployed logistic model (positive = higher estimated chance of a long stay). Numeric features are standardised; categorical features are one-hot. These are associations in historical data, not causal effects.</p></div>' +
          '<div><div class="detail-section-title" style="margin-top:0">Description text signals (TF-IDF)</div><div class="token-chips">' + textDrivers.map((t) => '<span class="token ' + (t.coef > 0 ? 'pos' : 'neg') + '">' + esc(t.term) + ' ' + (t.coef > 0 ? '+' : '−') + Math.abs(t.coef).toFixed(2) + '</span>').join('') + '</div>' +
            '<p class="fine mt-12">Words such as “adoption”, “adopted” and “email” lower estimated risk; words such as “whatsapp” or “baby” raise it in this historical corpus. Text features capture how listings were written — a rescuer-style signal, not a judgement about a pet’s worth. That is why the score only routes attention and never gates adoption.</p>' +
            '<div class="callout warn mt-16" style="font-size:12.5px"><strong>Limitations we own:</strong> labels come from 2019–2020 PetFinder.my listings and may drift; rescuers differ in writing style; the model does not see photos or videos; older and special-needs pets score higher because they historically waited longer. Retrain quarterly, monitor slice gaps, and keep a human review step for anomalies.</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      // Donor policy
      '<div class="panel"><div class="panel-head"><div><span class="kicker no-line">Model 2 · Next-ask policy</span><h2 style="font-family:var(--font-display);font-size:30px;margin-top:4px">What is the right ask for this supporter, right now?</h2><p>' + esc(donorMeta.training) + '. ' + esc(donorMeta.validation) + '.</p></div></div>' +
        '<div class="metric-grid" style="grid-template-columns:repeat(6,minmax(0,1fr))">' +
          '<div class="metric-card accent"><div class="m-label">DR policy value</div><div class="m-value">' + rm(mlPolicy['DR estimate']) + '</div><div class="m-sub">per moment; true simulator ' + rm(mlPolicy['True net / moment']) + '</div></div>' +
          '<div class="metric-card"><div class="m-label">vs always-RM10</div><div class="m-value">+' + pct(mlPolicy['Lift vs RM10 (true)'] / 0.73264, 0) + '</div><div class="m-sub">+RM' + Number(mlPolicy['Lift vs RM10 (true)']).toFixed(2) + ' per moment (true)</div></div>' +
          '<div class="metric-card"><div class="m-label">vs always-RM20</div><div class="m-value">+' + pct(mlPolicy['Lift vs RM20 (true)'] / 0.91898, 0) + '</div><div class="m-sub">+RM' + Number(mlPolicy['Lift vs RM20 (true)']).toFixed(2) + ' per moment (true)</div></div>' +
          '<div class="metric-card"><div class="m-label">Oracle ceiling</div><div class="m-value">' + rm(donorMeta.oracle_net_per_moment) + '</div><div class="m-sub">hindsight best arm per donor; policy captures ' + pct(mlPolicy['True net / moment'] / donorMeta.oracle_net_per_moment, 0) + '</div></div>' +
          '<div class="metric-card"><div class="m-label">Conversion AUC</div><div class="m-value">' + Number(conv['ROC-AUC']).toFixed(3) + '</div><div class="m-sub">Brier ' + Number(conv.Brier).toFixed(3) + ' · ECE ' + Number(conv['ECE (10 bins)'] * 100).toFixed(1) + '%</div></div>' +
          '<div class="metric-card"><div class="m-label">Train / test donors</div><div class="m-value">1,800 / 700</div><div class="m-sub">held-out synthetic supporters, clustered bootstrap CIs</div></div>' +
        '</div>' +
        '<div class="callout warn mb-16" style="font-size:12.5px"><strong>Read this first:</strong> the donor log is <strong>synthetic</strong>, generated from a documented five-segment behavioural simulator. It is not real giving data from PetFinder.my or any shelter. The lift numbers are scenario estimates that justify a pilot — they are not field evidence. The evaluation uses IPS and doubly-robust off-policy estimators because the logging policy (60% heuristic, 40% uniform) only explores amounts that were actually shown.</div>' +
        '<div class="two-col">' +
          '<div><div class="detail-section-title" style="margin-top:0">Off-policy evaluation on 700 held-out donors</div><div class="table-wrap"><table><thead><tr><th>Policy</th><th class="num">True net</th><th class="num">DR</th><th class="num">DR 95% CI</th><th class="num">IPS</th><th class="num">Direct</th><th class="num">vs RM10</th></tr></thead><tbody>' + policyRows + '</tbody></table></div>' +
            '<p class="fine mt-8">True net is the held-out simulator’s ground truth. DR (doubly robust) combines the outcome model with importance weights; IPS reweights logged outcomes; Direct is the outcome model alone. The deployed model scores every arm for every donor — no exploration gap — so the true simulator value is the fairest headline, while DR/IPS confirm the estimate is not an artefact of the logging policy.</p></div>' +
          '<div><div class="detail-section-title" style="margin-top:0">Sensitivity: does the lift survive different worlds?</div><div class="table-wrap"><table><thead><tr><th>Scenario</th><th class="num">Always RM10</th><th class="num">Always RM20</th><th class="num">PawFund ML</th><th class="num">vs RM10</th><th class="num">vs RM20</th><th class="num">Avg ask</th></tr></thead><tbody>' + sensRows + '</tbody></table></div>' +
            '<p class="fine mt-8">If supporters are 35% less generous in log-odds, the policy still earns +RM0.26 per moment over always-RM10. If they are much more price-sensitive (width × 0.70), it keeps +RM0.25 over RM10 and +RM0.13 over RM20, and the average chosen ask falls to RM10.79 — the model adapts. The ranking of policies is stable across all three scenarios.</p></div>' +
        '</div>' +
      '</div>' +
      // Simulator
      '<div class="panel"><div class="panel-head"><div><span class="kicker no-line">Try the policy</span><h2 style="font-family:var(--font-display);font-size:30px;margin-top:4px">Next-ask simulator.</h2><p>Move the sliders to describe a supporter and a pet’s priority. The same exported logistic policy used at checkout scores all four asks instantly, in your browser.</p></div></div>' +
        '<div class="sim-grid"><div>' + simFormHtml(s) + '</div><div class="sim-result" id="simResult" aria-live="polite">' + simResultHtml(s) + '</div></div>' +
        '<div class="assumption-list"><li>The policy scores P(give) for each arm RM5, RM10, RM20, RM50 and picks the arm maximising P(give) × net after fees.</li><li>It never uses sensitive attributes: only giving history, recency, engagement, pet-preference match, pet priority and moment type.</li><li>If a supporter picks a different amount, checkout respects their choice — the suggestion is not a paywall.</li><li>Offline, deterministic, no server calls. In production, log the chosen ask and outcomes to retrain and monitor.</li></div>' +
      '</div>' +
      // Reproducibility
      '<div class="panel"><div class="panel-head"><div><span class="kicker no-line">Reproducibility</span><h2 style="font-family:var(--font-display);font-size:28px;margin-top:4px">From notebook to browser, verified.</h2></div></div>' +
        '<div class="two-col"><div><p class="small" style="color:var(--ink-soft);line-height:1.55">The public Kaggle notebook trains both models, evaluates them with grouped cross-validation and off-policy estimators, and writes <span class="mono">artifacts/pawfund_artifacts.json</span>. A small export script embeds the weights into <span class="mono">app/js/models.js</span>; the pure-JavaScript engine mirrors the Python feature engineering and was parity-tested against the notebook on fixed pets and synthetic donors (max absolute difference under 10⁻⁸ — floating-point tolerance). No API keys, no training data and no raw PetFinder.my rows or photos ship in the app.</p>' +
          '<div class="callout mt-16" style="font-size:12.5px"><strong>What is real vs simulated:</strong> the risk model, its metrics, calibration and error analysis come from real PetFinder.my starter data. The donor log, conversion model, policy lift, shelters, pets, supporters, gifts, payouts and checkout are synthetic or simulated, and labelled that way throughout.</div></div>' +
          '<div><div class="detail-section-title" style="margin-top:0">Pipeline</div><div class="table-wrap"><table><tbody><tr><td><strong>1 · Notebook</strong></td><td class="small">Clean → features → GroupKFold risk model → synthetic donor simulator → OPE and sensitivity → figures and artifacts.</td></tr><tr><td><strong>2 · Export</strong></td><td class="small">Artifacts JSON → <span class="mono">app/js/models.js</span>; thresholds, weights, IDF and parity vectors included.</td></tr><tr><td><strong>3 · Engine</strong></td><td class="small"><span class="mono">app/js/engine.js</span> re-implements numeric, categorical and TF-IDF preprocessing in plain JavaScript.</td></tr><tr><td><strong>4 · Tests</strong></td><td class="small">Node parity tests compare browser scores with Python parity vectors and check fee, allocation and receipt invariants.</td></tr><tr><td><strong>5 · App</strong></td><td class="small">Static HTML/CSS/JS. No build step, no server, no network calls. Hosting is a CDN bucket; inference cost is RM0 per request.</td></tr></tbody></table></div></div></div>' +
      '</div>' +
    '</div>';
  }

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-lab]');
    if (!el) return;
    const act = el.getAttribute('data-lab');
    if (act === 'sim-persona') {
      e.preventDefault();
      refreshSim({ fromPersona: el.getAttribute('data-persona') });
    }
  });

  PF.views.lab = { render: renderLab, afterRender: bindLab };
})();
