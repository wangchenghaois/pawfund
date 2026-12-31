/* PawFund — shelter console: intake with live risk scoring, priority queue, campaigns, ledger, sandbox payouts, Pro preview. */
(function () {
  'use strict';
  const PF = window.PawFund;
  const {
    D, E, IC, state, save, render, rerender, petArt, $, $$, esc, rm, rm0, pct, round2, clamp, dateShort, dateLong,
    speciesName, ageLabel, breedName, stateName, shelterById, petById, petRaised, petRemaining, petGoalMet,
    petRisk, priorityQueue, shelterStats, openModal, closeModal, toast, BAND_LABEL
  } = PF;

  let goalTouched = false;
  let ledgerShowAll = false;
  const BATCH_SAMPLE = [
    'Name,Type,Breed1,Age,Gender,Color1,MaturitySize,FurLength,Vaccinated,Dewormed,Sterilized,Health,Fee,State,PhotoAmt,VideoAmt,Quantity,Description',
    'Snow,2,266,14,2,7,2,1,1,1,1,1,0,41326,5,0,1,"Healthy, playful cat ready for adoption. Email us to adopt Snow today!"',
    'Bobby,1,307,72,1,2,3,1,2,2,1,2,80,41326,1,0,1,"Bobby is a shy senior dog who needs daily medicine and a quiet home."',
    'Lucky,1,307,6,1,3,2,1,1,1,2,1,0,41326,9,1,1,"Lucky is a playful, healthy and vaccinated puppy. He is dewormed and ready for adoption. Email us to adopt Lucky today!"'
  ].join('\n');
  let batchResults = null;
  let batchError = '';

  const INTAKE_DEFAULT = {
    Name: '', Type: 1, Breed1: 307, Breed2: 0, Age: 24, Gender: 3, Color1: 2, Color2: 0,
    MaturitySize: 2, FurLength: 1, Vaccinated: 2, Dewormed: 2, Sterilized: 2, Health: 1, Fee: 0,
    State: 41326, PhotoAmt: 3, VideoAmt: 0, Quantity: 1, Description: ''
  };

  function options(items, value, zeroLabel) {
    let html = zeroLabel ? '<option value="0"' + (Number(value) === 0 ? ' selected' : '') + '>' + esc(zeroLabel) + '</option>' : '';
    html += items.map((it) => '<option value="' + it.id + '"' + (Number(value) === it.id ? ' selected' : '') + '>' + esc(it.name) + '</option>').join('');
    return html;
  }

  function intakePreviewHtml(input) {
    const risk = E.scoreRiskPet(input);
    const goal = D.suggestGoal(input);
    const top = risk.contributions.slice(0, 4);
    const chips = top.map((c) => '<span class="ip-chip' + (c.contrib < 0 ? ' neg' : '') + '">' + esc(c.label) + ' ' + (c.contrib > 0 ? '+' : '−') + Math.abs(c.contrib).toFixed(2) + '</span>').join('');
    const msg = risk.band === 'high'
      ? 'High priority: put this pet in the review queue first, add clearer photos and share their story.'
      : risk.band === 'watch'
        ? 'Watch: a clearer description, more photos or a video may help this pet get seen sooner.'
        : 'Steady: standard listing. Still check in after two weeks and share if interest is slow.';
    return '<div class="ip-top">' +
        '<div><div class="ip-label">Live risk score · computed in your browser</div><div class="ip-score" id="ipScore">' + pct(risk.p, 1) + '</div>' +
          '<div><span class="ip-band badge badge-' + risk.band + '" id="ipBand">' + BAND_LABEL[risk.band] + '</span> <span class="fine" style="color:#BFD4CC">est. chance of waiting &gt;100 days</span></div></div>' +
        '<div style="text-align:right"><div class="ip-label">Suggested goal</div><div class="ip-score" style="font-size:27px" id="ipGoal">' + rm0(goal) + '</div><div class="fine" style="color:#BFD4CC">RM5/day × 30, or ×45 if senior / special need</div></div>' +
      '</div>' +
      '<div class="ip-desc" id="ipDesc">' + msg + ' Prioritisation aid only — not a diagnosis or adoption guarantee.</div>' +
      '<div class="ip-drivers" id="ipDrivers">' + chips + '</div>';
  }

  function intakeFormHtml(shelter) {
    const d = Object.assign({}, INTAKE_DEFAULT, { State: shelter.state });
    const breeds = (type) => D.breeds.filter((b) => b.type === Number(type));
    return '<form id="intakeForm" novalidate>' +
      '<div class="intake-grid">' +
        '<div class="field"><label for="inName">Pet name</label><input type="text" id="inName" maxlength="30" placeholder="e.g. Snow" autocomplete="off" value="' + esc(d.Name) + '"></div>' +
        '<div class="field"><label for="inType">Species</label><select id="inType">' + options([{ id: 1, name: 'Dog' }, { id: 2, name: 'Cat' }], d.Type) + '</select></div>' +
        '<div class="field"><label for="inBreed1">Primary breed</label><select id="inBreed1">' + options(breeds(d.Type), d.Breed1) + '</select></div>' +
        '<div class="field"><label for="inBreed2">Second breed</label><select id="inBreed2">' + options(breeds(d.Type), d.Breed2, 'None / purebred') + '</select></div>' +
        '<div class="field"><label for="inAge">Age (months)</label><input type="number" id="inAge" min="0" max="360" step="1" value="' + d.Age + '"></div>' +
        '<div class="field"><label for="inGender">Gender</label><select id="inGender">' + options(D.opts.gender, d.Gender) + '</select></div>' +
        '<div class="field"><label for="inColor1">Primary colour</label><select id="inColor1">' + options(D.colors, d.Color1) + '</select></div>' +
        '<div class="field"><label for="inColor2">Second colour</label><select id="inColor2">' + options(D.colors, d.Color2, 'None') + '</select></div>' +
        '<div class="field"><label for="inMaturity">Size</label><select id="inMaturity">' + options(D.opts.maturity, d.MaturitySize) + '</select></div>' +
        '<div class="field"><label for="inFur">Fur length</label><select id="inFur">' + options(D.opts.fur, d.FurLength) + '</select></div>' +
        '<div class="field"><label for="inVaccinated">Vaccinated</label><select id="inVaccinated">' + options(D.opts.yesNo, d.Vaccinated) + '</select></div>' +
        '<div class="field"><label for="inDewormed">Dewormed</label><select id="inDewormed">' + options(D.opts.yesNo, d.Dewormed) + '</select></div>' +
        '<div class="field"><label for="inSterilized">Sterilised</label><select id="inSterilized">' + options(D.opts.yesNo, d.Sterilized) + '</select></div>' +
        '<div class="field"><label for="inHealth">Health</label><select id="inHealth">' + options(D.opts.health, d.Health) + '</select></div>' +
        '<div class="field"><label for="inFee">Adoption fee (RM)</label><input type="number" id="inFee" min="0" max="2000" step="1" value="' + d.Fee + '"></div>' +
        '<div class="field"><label for="inState">State</label><select id="inState">' + options(D.states, d.State) + '</select></div>' +
        '<div class="field"><label for="inPhotos">Photos</label><input type="number" id="inPhotos" min="0" max="30" step="1" value="' + d.PhotoAmt + '"></div>' +
        '<div class="field"><label for="inVideos">Videos</label><input type="number" id="inVideos" min="0" max="10" step="1" value="' + d.VideoAmt + '"></div>' +
        '<div class="field"><label for="inQuantity">Pets in profile</label><input type="number" id="inQuantity" min="1" max="20" step="1" value="' + d.Quantity + '"></div>' +
        '<div class="field"><label for="inGoal">Campaign goal (RM)</label><input type="number" id="inGoal" min="5" max="100000" step="5" value="' + D.suggestGoal(d) + '"><span class="hint">Auto-suggested from age and health; edit if you wish.</span></div>' +
        '<div class="field span-2"><label for="inDescription">Description shown to supporters</label><textarea id="inDescription" maxlength="900" placeholder="Tell supporters what this pet is like, what care they need, and how to adopt. Clear, honest details help."></textarea><span class="hint">Text is scored by the TF-IDF part of the model. Try including health or care needs honestly.</span></div>' +
      '</div>' +
      '<div class="intake-preview" id="intakePreview">' + intakePreviewHtml(d) + '</div>' +
      '<div class="intake-actions">' +
        '<button type="button" class="btn btn-primary" data-sa="add-pet">' + IC.plus + ' Add to queue &amp; publish</button>' +
        '<button type="button" class="btn btn-ghost" data-sa="reset-intake">Reset form</button>' +
      '</div>' +
      '<p class="fine mt-12">Fresh inputs are scored live with the same exported model that runs on the public Care Moments page. New pets appear immediately in the queue, campaigns table and public pet grid.</p>' +
    '</form>';
  }

  function readIntake() {
    const val = (id, fallback) => { const el = document.getElementById(id); return el ? el.value : fallback; };
    const num = (id, fallback) => { const n = Number(val(id, fallback)); return Number.isFinite(n) ? n : fallback; };
    const text = (id) => String(val(id, '') || '');
    return {
      Name: text('inName').trim(), Type: num('inType', 1), Breed1: num('inBreed1', 307), Breed2: num('inBreed2', 0),
      Age: clamp(num('inAge', 24), 0, 360), Gender: num('inGender', 3), Color1: num('inColor1', 2), Color2: num('inColor2', 0),
      Color3: 0, MaturitySize: num('inMaturity', 2), FurLength: num('inFur', 1), Vaccinated: num('inVaccinated', 2),
      Dewormed: num('inDewormed', 2), Sterilized: num('inSterilized', 2), Health: num('inHealth', 1),
      Fee: clamp(num('inFee', 0), 0, 2000), State: num('inState', 41326), PhotoAmt: clamp(num('inPhotos', 3), 0, 30),
      VideoAmt: clamp(num('inVideos', 0), 0, 10), Quantity: clamp(num('inQuantity', 1), 1, 20), Description: text('inDescription').trim(),
      _goal: Math.max(5, round2(num('inGoal', 150)))
    };
  }
  function cleanPet(src) {
    const out = {};
    for (const k of Object.keys(src)) if (k.charAt(0) !== '_') out[k] = src[k];
    return out;
  }
  function refreshPreview() {
    const root = document.getElementById('intakePreview');
    if (!root) return;
    const input = readIntake();
    if (!goalTouched) {
      const goalEl = document.getElementById('inGoal');
      if (goalEl) goalEl.value = D.suggestGoal(input);
      input._goal = D.suggestGoal(input);
    }
    root.innerHTML = intakePreviewHtml(cleanPet(input));
  }
  function refreshBreeds() {
    const typeEl = document.getElementById('inType'); if (!typeEl) return;
    const list = D.breeds.filter((b) => b.type === Number(typeEl.value));
    const b1 = document.getElementById('inBreed1'), b2 = document.getElementById('inBreed2');
    if (b1) b1.innerHTML = options(list, typeEl.value === '2' ? 266 : 307);
    if (b2) b2.innerHTML = options(list, 0, 'None / purebred');
  }
  function onIntakeEvent(e) {
    const t = e.target;
    if (!t || !t.id) return;
    if (t.id === 'inType') refreshBreeds();
    if (t.id === 'inGoal') goalTouched = true;
    refreshPreview();
  }
  function bindShelter() {
    const form = document.getElementById('intakeForm');
    if (form) {
      form.addEventListener('input', onIntakeEvent);
      form.addEventListener('change', onIntakeEvent);
    }
  }

  function queueHtml(shelter) {
    const queue = priorityQueue(shelter.id);
    if (!queue.length) return '<div class="empty-state">No open campaigns right now. Add a pet with the intake form, or reopen a closed campaign below.</div>';
    const rows = queue.map((p, i) => {
      const risk = petRisk(p);
      const remaining = petRemaining(p);
      const progress = clamp(petRaised(p.id) / p.goal, 0, 1);
      return '<tr>' +
        '<td><span class="rank-num">' + (i + 1) + '</span></td>' +
        '<td><div class="tbl-pet"><span class="avatar">' + petArt(p) + '</span><div><b>' + esc(p.Name) + '</b><small>' + speciesName(p.Type) + ' · ' + ageLabel(p.Age) + ' · ' + esc(breedName(p.Breed1)) + '</small></div></div></td>' +
        '<td><span class="badge badge-' + risk.band + '">' + pct(risk.p, 0) + ' · ' + BAND_LABEL[risk.band] + '</span><div class="bar ' + risk.band + '" style="margin-top:5px;width:110px"><span style="width:' + (risk.p * 100).toFixed(0) + '%"></span></div></td>' +
        '<td class="mono">' + p.daysWaiting + 'd</td>' +
        '<td class="progress-cell"><div class="bar"><span style="width:' + (progress * 100).toFixed(0) + '%"></span></div><small>' + rm0(remaining) + ' to go · ' + Math.round(progress * 100) + '%</small></td>' +
        '<td style="white-space:nowrap"><button type="button" class="pill-btn" data-sa="view-pet" data-pet="' + esc(p.id) + '">Details</button> <button type="button" class="pill-btn" data-sa="toggle-adopt" data-pet="' + esc(p.id) + '" title="Remove from queue and mark as adopted">Adopted</button></td>' +
      '</tr>';
    }).join('');
    return '<div class="table-wrap"><table class="queue-table"><thead><tr><th>#</th><th>Pet</th><th>Risk of long stay</th><th>Wait</th><th>Campaign</th><th>Actions</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
  }

  function campaignsHtml(shelter) {
    const pets = state().pets.filter((p) => p.shelterId === shelter.id).sort((a, b) => {
      if (a.adopted !== b.adopted) return a.adopted ? 1 : -1;
      return petRisk(b).p - petRisk(a).p;
    });
    if (!pets.length) return '<div class="empty-state">No campaigns yet for this shelter.</div>';
    const rows = pets.map((p) => {
      const risk = petRisk(p);
      const raised = petRaised(p.id);
      const progress = clamp(raised / p.goal, 0, 1);
      const full = petGoalMet(p);
      const status = p.adopted ? '<span class="badge badge-neutral">Adopted · closed</span>' : full ? '<span class="badge badge-paw">Goal met · overflow</span>' : '<span class="badge badge-teal">Open</span>';
      return '<tr>' +
        '<td><div class="tbl-pet"><span class="avatar">' + petArt(p) + '</span><div><b>' + esc(p.Name) + '</b><small>' + speciesName(p.Type) + ' · ' + ageLabel(p.Age) + '</small></div></div></td>' +
        '<td><span class="badge badge-' + risk.band + '">' + pct(risk.p, 0) + '</span></td>' +
        '<td class="num mono">' + rm0(p.goal) + '</td>' +
        '<td class="num mono">' + rm0(raised) + '</td>' +
        '<td class="progress-cell"><div class="bar' + (full ? ' full' : '') + '"><span style="width:' + (progress * 100).toFixed(0) + '%"></span></div><small>' + Math.round(progress * 100) + '% funded</small></td>' +
        '<td>' + status + '</td>' +
        '<td style="white-space:nowrap"><button type="button" class="pill-btn" data-sa="view-pet" data-pet="' + esc(p.id) + '">View</button> <button type="button" class="pill-btn" data-sa="toggle-adopt" data-pet="' + esc(p.id) + '">' + (p.adopted ? 'Reopen' : 'Mark adopted') + '</button></td>' +
      '</tr>';
    }).join('');
    return '<div class="table-wrap"><table><thead><tr><th>Pet</th><th>Risk</th><th class="num">Goal</th><th class="num">Raised</th><th>Progress</th><th>Status</th><th>Actions</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
  }

  function ledgerRows(shelter) {
    return state().ledger.filter((e) => e.shelterId === shelter.id).slice().sort((a, b) => b.ts - a.ts);
  }
  function ledgerHtml(shelter) {
    const all = ledgerRows(shelter);
    const shown = ledgerShowAll ? all : all.slice(0, 10);
    if (!all.length) return '<div class="empty-state">No gifts yet. Complete a Care Moment checkout to see ledger entries here.</div>';
    const rows = shown.map((e) => {
      const p = petById(e.petId);
      const flags = (e.pawpal ? ' <span class="badge badge-paw">PawPal</span>' : '') + (e.topUp ? ' <span class="badge badge-teal">fee covered</span>' : '') + (e.source === 'seed' ? ' <span class="badge badge-neutral">seed</span>' : '');
      return '<tr>' +
        '<td><span class="receipt-id" style="font-size:10.5px">' + esc(e.receipt) + '</span><div class="fine" style="margin-top:3px">' + dateShort(e.ts) + '</div></td>' +
        '<td><b>' + esc(e.donor) + '</b>' + (e.anonymous ? ' <span class="badge badge-neutral">anon</span>' : '') + '</td>' +
        '<td>' + esc(p ? p.Name : '—') + '</td>' +
        '<td><span class="badge ' + (e.method === 'card' ? 'badge-sand' : 'badge-teal') + '">' + (e.method === 'card' ? 'Card' : 'FPX') + '</span></td>' +
        '<td class="num mono">' + rm(e.amount) + '</td>' +
        '<td class="num mono">' + rm(e.fee) + '</td>' +
        '<td class="num mono"><strong>' + rm(e.net) + '</strong></td>' +
        '<td>' + (flags || '<span class="fine">—</span>') + '</td>' +
      '</tr>';
    }).join('');
    return '<div class="table-wrap"><table><thead><tr><th>Receipt / date</th><th>Donor</th><th>Pet</th><th>Method</th><th class="num">Gift</th><th class="num">Fee</th><th class="num">Net to shelter</th><th>Flags</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<div class="panel-head" style="margin:12px 0 0;align-items:center"><p>Showing ' + shown.length + ' of ' + all.length + ' ledger entries · newest first. Gross raised in campaigns uses gift amounts; shelter net and payout use net after processing fees.</p>' +
      (all.length > 10 ? '<button type="button" class="text-btn" data-sa="toggle-ledger">' + (ledgerShowAll ? 'Show latest 10' : 'Show all ' + all.length) + '</button>' : '') + '</div>';
  }

  function payoutHtml(shelter, stats) {
    const payouts = state().payouts.filter((p) => p.shelterId === shelter.id).slice().sort((a, b) => b.ts - a.ts);
    const recent = payouts.slice(0, 4).map((p) => '<div class="b-row"><span>' + dateShort(p.ts) + ' · ' + esc(p.bank) + '</span><span class="mono">− ' + rm(p.amount) + '</span></div>').join('');
    return '<div class="payout-box">' +
      '<div class="p-label">Available to withdraw · sandbox</div>' +
      '<div class="p-amount">' + rm(stats.available) + '</div>' +
      '<p>Net gifts ' + rm(stats.net) + ' − sandbox payouts ' + rm(stats.paid) + '. In production this balance sits in a licensed payment gateway account and is paid to the shelter’s verified bank account on a fixed schedule (e.g. monthly or on request).</p>' +
      '<button type="button" class="btn btn-dark btn-sm" data-sa="payout"' + (stats.available < 1 ? ' disabled' : '') + '>' + IC.shield + ' Simulate payout to verified bank</button>' +
      '<div class="fine mt-12">No real bank transfer is made. Payouts are recorded in this browser and subtract from the available balance.</div>' +
      (recent ? '<div class="mt-12" style="border-top:1px solid var(--line);padding-top:6px"><div class="p-label" style="margin-bottom:3px">Payout history</div>' + recent + '</div>' : '') +
    '</div>';
  }

  function batchHtml() {
    const resHtml = batchError
      ? '<div class="callout warn" style="font-size:12px">' + esc(batchError) + '</div>'
      : batchResults
        ? '<div class="batch-results"><table><thead><tr><th>Name</th><th class="num">Risk</th><th>Band</th></tr></thead><tbody>' +
          batchResults.map((r) => '<tr><td>' + esc(r.Name || '(no name)') + '</td><td class="num mono">' + pct(r.p, 1) + '</td><td><span class="badge badge-' + r.band + '">' + BAND_LABEL[r.band] + '</span></td></tr>').join('') +
          '</tbody></table></div>'
        : '<div class="empty-state" style="border:1px dashed var(--line-strong);border-radius:14px;height:100%;display:flex;align-items:center;justify-content:center">Results appear here after you press “Score batch”.</div>';
    return '<details class="fold pro-details"><summary><span>Pro tools preview — batch CSV scoring for shelters <span class="badge badge-paw">Premium feature concept</span></span></summary><div class="fold-body">' +
      '<p class="small" style="color:var(--ink-soft);line-height:1.5;max-width:820px">A shelter could upload a CSV export of its listings and get risk scores for the whole intake in one pass. This preview runs <strong>entirely in your browser</strong> on the same exported model. No file is uploaded anywhere. In the business model this is an optional RM39/month shelter tool (free during the pilot) and a candidate Premium Feature Award feature; core fundraising and the public pet page stay free.</p>' +
      '<div class="batch-grid"><div><label class="fine strong" for="batchCsv">Paste CSV (first row = column names)</label><textarea id="batchCsv" spellcheck="false">' + esc(BATCH_SAMPLE) + '</textarea><div class="intake-actions"><button type="button" class="btn btn-teal btn-sm" data-sa="score-batch">Score batch</button><button type="button" class="text-btn" data-sa="reset-batch">Reset sample</button></div></div>' +
      '<div><div class="fine strong" style="margin-bottom:4px">Scored pets</div><div id="batchOut">' + resHtml + '</div></div></div>' +
    '</div></details>';
  }

  function renderShelter() {
    const s = state();
    const shelter = shelterById(s.shelterId) || s.shelters[0];
    const stats = shelterStats(shelter.id);
    const queue = priorityQueue(shelter.id);
    const next = queue[0];
    const tabs = s.shelters.map((sh) => {
      const st = shelterStats(sh.id);
      return '<button type="button" class="shelter-tab' + (sh.id === shelter.id ? ' active' : '') + '" data-sa="switch-shelter" data-shelter="' + esc(sh.id) + '"><strong>' + esc(sh.name) + '</strong><small>' + esc(sh.city) + ' · ' + st.active + ' active · ' + rm0(st.available) + ' available</small></button>';
    }).join('');
    const kpis = '<div class="kpi-grid">' +
      '<div class="kpi"><div class="k-label">Gross raised</div><div class="k-value">' + rm0(stats.raised) + '</div><div class="k-sub">' + esc(stats.entries) + ' ledger entries · all campaigns</div></div>' +
      '<div class="kpi"><div class="k-label">Net after fees</div><div class="k-value">' + rm0(stats.net) + '</div><div class="k-sub">processing fees ' + rm(stats.raised - stats.net) + ' · platform cut RM0</div></div>' +
      '<div class="kpi"><div class="k-label">Paid out · sandbox</div><div class="k-value">' + rm0(stats.paid) + '</div><div class="k-sub">' + esc(stats.payouts) + ' payout(s) to ' + esc(shelter.payoutBank) + '</div></div>' +
      '<div class="kpi accent"><div class="k-label">Available to withdraw</div><div class="k-value">' + rm0(stats.available) + '</div><div class="k-sub">net gifts − sandbox payouts</div></div>' +
      '<div class="kpi"><div class="k-label">Pets needing attention</div><div class="k-value">' + stats.high + ' <span style="font-size:14px;font-family:var(--font-ui);font-weight:650;color:var(--muted)">high priority</span></div><div class="k-sub">' + stats.active + ' active · ' + stats.adopted + ' adopted · ' + esc(queue.length) + ' in queue</div></div>' +
    '</div>';
    const head = '<section class="page-head"><div class="page-head-row"><div><span class="kicker">Verified shelter workspace</span><h1>Shelter Console</h1><p>Add a pet from fresh inputs, watch the risk model score it live, see who needs attention first, and follow every ringgit from sandbox checkout to payout.</p></div>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-sa="go-public">' + IC.paw + ' Preview public pet grid ' + IC.arrow + '</button></div>' +
      '<div class="shelter-switcher">' + tabs + '</div>' +
      '<div class="shelter-meta"><span class="badge badge-teal">' + IC.shield + ' Verified shelter</span><span><strong>' + esc(shelter.contact) + '</strong> · since ' + esc(shelter.since) + '</span><span>' + esc(shelter.stateName) + '</span><span>Payout account: ' + esc(shelter.payoutBank) + '</span><div class="blurb">' + esc(shelter.blurb) + '</div></div></section>';
    const intakePanel = '<div class="panel"><div class="panel-head"><div><span class="kicker no-line">New intake</span><h2 style="font-family:var(--font-display);font-size:26px;margin-top:3px">Score a pet as you type.</h2><p>All fields optional except name and description. Try changing age, health, photos or wording to see the score move.</p></div></div>' + intakeFormHtml(shelter) + '</div>';
    const queuePanel = '<div class="panel"><div class="panel-head"><div><span class="kicker no-line">Priority queue</span><h2 style="font-family:var(--font-display);font-size:26px;margin-top:3px">' + (next ? 'Next up: ' + esc(next.Name) + '.' : 'Queue is clear.') + '</h2><p>Open campaigns ranked by model risk, then days waiting. Adopted and fully funded pets leave the queue; new gifts to a full campaign overflow to the next pet.</p></div></div>' + queueHtml(shelter) +
      '<div class="callout mt-16" style="font-size:12.5px"><strong>Why this order?</strong> ' + (next ? esc(next.Name) + ' has the highest estimated chance of still waiting after 100 days (' + pct(petRisk(next).p, 0) + '), so a share, photo refresh or fundraiser goes here first.' : 'Add a pet to see the queue.') + ' The score is a prioritisation aid — never a reason to deny an adoption.</div>' +
    '</div>';
    const campaignsPanel = '<div class="panel mt-20"><div class="panel-head"><div><span class="kicker no-line">Campaigns</span><h2 style="font-family:var(--font-display);font-size:26px;margin-top:3px">Every campaign, one source of truth.</h2><p>Goal met campaigns still accept gifts — PawFund automatically overflows the excess to the next overlooked pet in this shelter, then across the network.</p></div></div>' + campaignsHtml(shelter) + '</div>';
    const ledgerPanel = '<div class="panel mt-20"><div class="panel-head"><div><span class="kicker no-line">Donation ledger</span><h2 style="font-family:var(--font-display);font-size:26px;margin-top:3px">Follow every ringgit.</h2><p>Each checkout writes one entry per allocation. Top-ups cover processing fees, so the shelter receives the full gift on those rows.</p></div><div class="ledger-tools"><button type="button" class="btn btn-ghost btn-sm" data-sa="export-csv">Download ledger CSV</button></div></div>' + ledgerHtml(shelter) + '</div>';
    const moneyPanel = '<div class="panel"><div class="panel-head"><div><span class="kicker no-line">Sandbox payouts</span><h2 style="font-family:var(--font-display);font-size:26px;margin-top:3px">From ledger to shelter bank.</h2><p>Withdraw the available balance to the verified sandbox account. This records a payout; no real transfer happens.</p></div></div>' + payoutHtml(shelter, stats) +
      '<div class="callout mt-16" style="font-size:12.5px"><strong>Production flow:</strong> gifts settle in a licensed payment gateway (e.g. FPX/card via a Malaysian PSP) into a dedicated shelter account. Payouts to the shelter’s verified bank account happen on a published schedule; every payout references ledger receipts. PawFund takes RM0 from gifts.</div>' +
    '</div>';
    const twoCol = '<div class="two-col mt-20">' + intakePanel + queuePanel + '</div>';
    const moneyCols = '<div class="two-col mt-20">' + ledgerPanel + moneyPanel + '</div>';
    return head + kpis + twoCol + campaignsPanel + moneyCols + batchHtml();
  }

  // ---------- CSV export ----------
  function csvCell(v) {
    const s = String(v === null || v === undefined ? '' : v);
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function exportLedgerCsv() {
    const shelter = shelterById(state().shelterId);
    const rows = ledgerRows(shelter);
    const header = ['receipt', 'date_iso', 'donor', 'anonymous', 'pet', 'campaign_id', 'method', 'sandbox_topup', 'gift_rm', 'processing_fee_rm', 'net_to_shelter_rm', 'pawpal', 'source', 'moment_type'];
    const lines = [header.join(',')].concat(rows.map((e) => {
      const p = petById(e.petId);
      return [e.receipt, new Date(e.ts).toISOString(), e.donor, e.anonymous ? 'yes' : 'no', p ? p.Name : e.petId, e.petId, e.method, e.topUp ? 'yes' : 'no', e.amount.toFixed(2), e.fee.toFixed(2), e.net.toFixed(2), e.pawpal ? 'yes' : 'no', e.source, e.momentType].map(csvCell).join(',');
    }));
    const blob = new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'pawfund_' + shelter.id + '_sandbox_ledger.csv';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    toast('Ledger CSV downloaded — synthetic sandbox data only.');
  }

  // ---------- batch CSV parser ----------
  function parseCsv(text) {
    const rows = []; let row = [], field = '', inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false; }
        else field += ch;
      } else if (ch === '"') inQuotes = true;
      else if (ch === ',') { row.push(field); field = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(field); field = '';
        if (row.some((c) => c.trim() !== '')) rows.push(row);
        row = [];
      } else field += ch;
    }
    row.push(field);
    if (row.some((c) => c.trim() !== '')) rows.push(row);
    if (rows.length < 2) throw new Error('CSV needs a header row and at least one pet row.');
    const headers = rows[0].map((h) => h.trim());
    return rows.slice(1).map((r) => { const o = {}; headers.forEach((h, i) => { o[h] = r[i] !== undefined ? r[i].trim() : ''; }); return o; });
  }
  function scoreBatch() {
    const ta = document.getElementById('batchCsv');
    if (!ta) return;
    try {
      const rows = parseCsv(ta.value);
      batchError = '';
      batchResults = rows.slice(0, 200).map((row) => {
        const input = {};
        for (const k of Object.keys(row)) {
          if (['Name', 'Description'].indexOf(k) !== -1) input[k] = row[k];
          else if (k === 'Type' && /cat/i.test(row[k])) input[k] = 2;
          else if (k === 'Type' && /dog/i.test(row[k])) input[k] = 1;
          else input[k] = row[k] === '' ? 0 : Number(row[k]);
        }
        const res = E.scoreRiskPet(input);
        return { Name: row.Name || '', p: res.p, band: res.band };
      });
      const out = document.getElementById('batchOut');
      if (out) out.innerHTML = '<div class="batch-results"><table><thead><tr><th>Name</th><th class="num">Risk</th><th>Band</th></tr></thead><tbody>' + batchResults.map((r) => '<tr><td>' + esc(r.Name || '(no name)') + '</td><td class="num mono">' + pct(r.p, 1) + '</td><td><span class="badge badge-' + r.band + '">' + BAND_LABEL[r.band] + '</span></td></tr>').join('') + '</tbody></table></div>';
      toast('Scored ' + batchResults.length + ' pet' + (batchResults.length === 1 ? '' : 's') + ' locally — nothing left your browser.');
    } catch (err) {
      batchError = err.message; batchResults = null;
      const out = document.getElementById('batchOut');
      if (out) out.innerHTML = '<div class="callout warn" style="font-size:12px">' + esc(batchError) + '</div>';
      toast('Could not score batch: ' + err.message);
    }
  }

  // ---------- actions ----------
  function addPet() {
    const shelter = shelterById(state().shelterId);
    const raw = readIntake();
    if (!raw.Name) { toast('Give the pet a name first.'); const el = document.getElementById('inName'); if (el) el.focus(); return; }
    if (raw.Description.length < 10) { toast('Add a short description (at least 10 characters) so supporters know this pet.'); const el = document.getElementById('inDescription'); if (el) el.focus(); return; }
    const input = cleanPet(raw);
    const risk = E.scoreRiskPet(input);
    const id = 'pet_' + Date.now().toString(36);
    const pet = Object.assign({}, input, {
      id, shelterId: shelter.id, daysWaiting: 0, goal: raw._goal, adopted: false, isSeed: false,
      createdAt: Date.now(), quiz: Object.assign({}, D.quizGeneric, {
        q: 'What helps ' + input.Name + ' find the right family?',
        options: ['Clear photos, an honest description and a share from a friend', 'A very long list of keywords copied from other pets', 'Waiting quietly and hoping for the best']
      })
    });
    state().pets.push(pet);
    save(); goalTouched = false; rerender();
    toast(input.Name + ' published — risk ' + pct(risk.p, 0) + ' (' + BAND_LABEL[risk.band] + '), goal ' + rm0(pet.goal) + '.');
    const q = document.querySelector('.queue-table'); if (q && q.scrollIntoView) q.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function toggleAdopt(petId) {
    const pet = petById(petId);
    if (!pet) return;
    pet.adopted = !pet.adopted;
    save(); rerender();
    if (pet.adopted) toast(pet.Name + ' marked as adopted — removed from the priority queue and closed to new gifts.');
    else toast(pet.Name + ' reopened and returned to the priority queue.');
  }
  function doPayout() {
    const shelter = shelterById(state().shelterId);
    const stats = shelterStats(shelter.id);
    if (stats.available < 1) { toast('Nothing available to pay out yet — at least RM1 is needed.'); return; }
    const payout = { id: 'P' + Date.now(), shelterId: shelter.id, amount: stats.available, ts: Date.now(), bank: shelter.payoutBank, note: 'Sandbox payout', source: 'user' };
    state().payouts.push(payout);
    save(); rerender();
    toast('Sandbox payout of ' + rm(payout.amount) + ' to ' + shelter.short + ' recorded. No real bank transfer occurred.');
  }

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-sa]');
    if (!el) return;
    const act = el.getAttribute('data-sa');
    if (act === 'switch-shelter') { e.preventDefault(); state().shelterId = el.getAttribute('data-shelter'); save(); rerender(); }
    else if (act === 'go-public') { e.preventDefault(); PF.go('give'); }
    else if (act === 'add-pet') { e.preventDefault(); addPet(); }
    else if (act === 'reset-intake') {
      e.preventDefault(); goalTouched = false;
      if (PF.state().route === 'shelter') { rerender(); toast('Intake form cleared.'); }
    } else if (act === 'view-pet') { e.preventDefault(); if (PF.openDetail) PF.openDetail(el.getAttribute('data-pet')); }
    else if (act === 'toggle-adopt') { e.preventDefault(); toggleAdopt(el.getAttribute('data-pet')); }
    else if (act === 'payout') { e.preventDefault(); doPayout(); }
    else if (act === 'toggle-ledger') { e.preventDefault(); ledgerShowAll = !ledgerShowAll; rerender(); }
    else if (act === 'export-csv') { e.preventDefault(); exportLedgerCsv(); }
    else if (act === 'score-batch') { e.preventDefault(); scoreBatch(); }
    else if (act === 'reset-batch') {
      e.preventDefault(); const ta = document.getElementById('batchCsv'); if (ta) { ta.value = BATCH_SAMPLE; batchResults = null; batchError = ''; scoreBatch(); }
    }
  });

  PF.views.shelter = { render: renderShelter, afterRender: bindShelter };
})();
