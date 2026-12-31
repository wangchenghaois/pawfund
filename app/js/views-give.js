/* PawFund — supporter Care Moments view: hero, personas, pets, care flow, checkout, receipts. */
(function () {
  'use strict';
  const PF = window.PawFund;
  const {
    D, E, IC, state, save, render, rerender, go, petArt, $, $$, esc, rm, rm0, pct, round2, clamp, dateShort, dateLong,
    speciesName, ageLabel, breedName, shelterById, petById, currentPersona, calcFee, calcNet,
    petRaised, petNet, petRemaining, petGoalMet, petRisk, priorityQueue, petCareDays, overallStats,
    momentsFor, recordMoment, recommendFor, nextAskCopy, whyAskText, planAllocation, processDonation,
    runPawPalRenewal, openModal, setModal, closeModal, toast, copyText,
    BAND_LABEL, MOMENT_LABEL, SEG_LABEL
  } = PF;

  let care = null;          // active care flow
  let detailPetId = null;   // active pet detail
  let payTimer = null;

  // ---------- main view ----------
  function heroHtml() {
    const persona = currentPersona();
    const s = state();
    const featured = petById('luna') || s.pets[0];
    const risk = petRisk(featured);
    const ask = nextAskCopy(persona, featured, 'virtual_care');
    return '<section class="hero">' +
      '<div class="hero-copy-col">' +
        '<span class="kicker">PetFinder.my · AI Fur Good 2027</span>' +
        '<h1 class="display">Small moments.<br><span class="serif-italic">Real care days.</span></h1>' +
        '<p class="hero-copy">PawFund turns everyday pet-lover moments — a virtual cuddle, a quiz, a shared story — into small, verified gifts for the rescue pets most likely to be overlooked. The next-ask model suggests an amount; you stay in control.</p>' +
        '<div class="hero-actions">' +
          '<a class="btn btn-primary btn-lg" href="#petGrid" data-pf="scroll-pets">Meet the pets ' + IC.arrow + '</a>' +
          '<a class="btn btn-ghost btn-lg" href="#money" data-pf="go-money">Where the money goes</a>' +
        '</div>' +
        '<div class="trust-row">' +
          '<span>' + IC.check + ' Sandbox payments only</span>' +
          '<span>' + IC.lock + ' No card details stored</span>' +
          '<span>' + IC.shield + ' Verified shelters</span>' +
          '<span>' + IC.sparkle + ' Runs offline in your browser</span>' +
        '</div>' +
      '</div>' +
      '<div class="hero-stage">' +
        '<svg class="hero-doodle" viewBox="0 0 64 64" fill="none" aria-hidden="true"><path d="M32 5l6.5 17.5L56 29l-17.5 6.5L32 53l-6.5-17.5L8 29l17.5-6.5L32 5z" stroke="currentColor" stroke-width="3.2" stroke-linejoin="round"/></svg>' +
        '<svg class="hero-doodle-2" viewBox="0 0 40 40" fill="none" aria-hidden="true"><circle cx="20" cy="20" r="15" stroke="currentColor" stroke-width="3"/><path d="M20 11v18M11 20h18" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>' +
        '<div class="hero-art-wrap">' + petArt(featured) + '</div>' +
        '<div class="hero-badge"><span class="badge-dot"></span><div><strong>' + esc(featured.Name) + ' · Day ' + esc(featured.daysWaiting) + ' waiting</strong><small>' + BAND_LABEL[risk.band] + ' · ' + pct(risk.p, 0) + ' chance of a long stay</small></div></div>' +
        '<div class="hero-float"><div class="suggest-label">Suggested for ' + esc(persona.name) + '</div><div class="suggest-amount">' + rm0(ask.rec.best) + '</div><p>for ' + esc(featured.Name) + ' · about ' + (E.netRevenueForAsk(ask.rec.best) / 5).toFixed(1) + ' care days. Change or skip it any time.</p></div>' +
      '</div>' +
    '</section>';
  }

  function howStripHtml() {
    return '<section class="how-strip" aria-label="How PawFund works">' +
      '<div class="how-step"><span class="how-num">1</span><div><h3>Do a tiny care moment</h3><p>Send a virtual cuddle, take a pet quiz, share a story or save a favourite. It costs nothing and takes seconds.</p></div></div>' +
      '<div class="how-step"><span class="how-num">2</span><div><h3>See a personalised ask</h3><p>A next-ask model reads giving history, recency, engagement and pet fit — then suggests RM5, 10, 20 or 50 with the reasoning shown.</p></div></div>' +
      '<div class="how-step"><span class="how-num">3</span><div><h3>Give in a sandbox checkout</h3><p>See the fee breakdown before paying. Verified shelters get the net; if a campaign is full, your gift flows to the next overlooked pet.</p></div></div>' +
    '</section>';
  }

  function snapshotHtml() {
    const persona = currentPersona();
    const s = state();
    const featured = petById('luna') || s.pets[0];
    const ask = nextAskCopy(persona, featured, 'virtual_care');
    const stats = overallStats();
    const moments = momentsFor(persona.id).length;
    const pp = persona.pawpal;
    const pills = s.supporters.map((p) => '<button type="button" class="persona-pill' + (p.id === persona.id ? ' active' : '') + '" data-pf="switch-persona" data-persona="' + esc(p.id) + '" aria-pressed="' + (p.id === persona.id) + '"><span class="pdot" style="background:' + esc(p.color) + '"></span>' + esc(p.name) + ' · ' + SEG_LABEL[p.segment] + '</button>').join('');
    const ppRow = pp && pp.active
      ? '<div class="snap-pawpal"><span class="tag">PawPal active</span><span>' + rm0(pp.amount) + '/month for <strong>' + esc((petById(pp.petId) || { Name: 'the next overlooked pet' }).Name) + '</strong> · next sandbox renewal in ' + esc(pp.nextInDays) + ' days</span><button type="button" class="btn btn-on-dark btn-sm" data-pf="run-pawpal">Run next renewal</button></div>'
      : '<div class="snap-pawpal"><span class="tag">PawPal</span><span>Not active yet. Tick “Make this a monthly PawPal” in sandbox checkout to schedule a simulated monthly gift.</span></div>';
    return '<section class="snapshot" aria-label="Live demo snapshot">' +
      '<div>' +
        '<div class="snap-label">Try it as a supporter</div>' +
        '<div class="persona-pills">' + pills + '</div>' +
        '<p class="snap-note">Synthetic demo profiles. Switching changes giving history, pet match and the suggested ask. No real supporter data is used.</p>' +
      '</div>' +
      '<div>' +
        '<div class="snap-stats">' +
          '<div class="snap-stat"><span>Next ask</span><strong>' + rm0(ask.rec.best) + '</strong><small>for ' + esc(featured.Name) + '</small></div>' +
          '<div class="snap-stat"><span>Giving history</span><strong>' + esc(persona.prior_gifts) + ' gifts</strong><small>' + (persona.prior_gifts ? 'avg ' + rm0(persona.avg_gift) : 'first-time giver') + '</small></div>' +
          '<div class="snap-stat"><span>Moments here</span><strong>' + esc(moments) + '</strong><small>this browser</small></div>' +
          '<div class="snap-stat"><span>PawPal</span><strong>' + (pp && pp.active ? rm0(pp.amount) + '/mo' : 'Off') + '</strong><small>' + (pp && pp.active ? 'next in ' + esc(pp.nextInDays) + 'd' : 'optional') + '</small></div>' +
          '<div class="snap-stat"><span>Demo raised</span><strong>' + rm0(stats.raised) + '</strong><small>' + stats.careDays.toFixed(1) + ' care days net</small></div>' +
        '</div>' +
        ppRow +
      '</div>' +
      '<div class="snap-controls">' +
        '<label class="switch-row"><span>Quiet mode</span><span class="switch"><input type="checkbox" id="quietToggle"' + (s.quietMode ? ' checked' : '') + ' aria-label="Quiet mode"><span class="slider"></span></span></label>' +
        '<button type="button" class="btn btn-on-dark btn-sm" data-pf="reset-demo">' + IC.refresh + ' Reset demo</button>' +
      '</div>' +
    '</section>';
  }

  function petCardHtml(pet) {
    const persona = currentPersona();
    const risk = petRisk(pet);
    const shelter = shelterById(pet.shelterId);
    const raised = petRaised(pet.id);
    const remaining = petRemaining(pet);
    const full = petGoalMet(pet);
    const progress = clamp(raised / pet.goal, 0, 1);
    const fav = persona.favorites.indexOf(pet.id) !== -1;
    const band = risk.band;
    const wait = pet.adopted ? 'Adopted' : (full ? 'Goal met' : 'Day ' + pet.daysWaiting + ' waiting');
    const toGo = full
      ? '<div class="goal-met-note">Goal met — new gifts overflow to the next overlooked pet.</div>'
      : '';
    const actions = pet.adopted
      ? '<button type="button" class="btn btn-ghost btn-sm" data-pf="open-detail" data-pet="' + esc(pet.id) + '">See their story</button>'
      : '<button type="button" class="btn btn-primary" data-pf="open-care" data-pet="' + esc(pet.id) + '">' + IC.heart + ' Care for ' + esc(pet.Name) + '</button>' +
        '<button type="button" class="btn btn-ghost btn-icon fav-btn' + (fav ? ' is-fav' : '') + '" data-pf="toggle-fav" data-pet="' + esc(pet.id) + '" aria-label="' + (fav ? 'Remove ' + esc(pet.Name) + ' from favourites' : 'Add ' + esc(pet.Name) + ' to favourites') + '" aria-pressed="' + fav + '">' + (fav ? IC.heartFill : IC.heart) + '</button>';
    return '<article class="pet-card' + (pet.adopted ? ' is-adopted' : '') + '" data-pet-card="' + esc(pet.id) + '">' +
      '<div class="pet-art">' + petArt(pet) +
        '<span class="band-pill band-' + band + '">' + BAND_LABEL[band] + '</span>' +
        '<span class="wait-pill">' + esc(wait) + '</span>' +
      '</div>' +
      '<div class="pet-body">' +
        '<div class="pet-title-row"><div><h3>' + esc(pet.Name) + '</h3><div class="pet-meta">' + speciesName(pet.Type) + ' · ' + ageLabel(pet.Age) + ' · ' + esc(breedName(pet.Breed1)) + '</div><div class="fine">' + esc(shelter ? shelter.name : '') + ' · ' + esc(shelter ? shelter.city : '') + '</div></div>' +
          '<div class="pet-risk"><b>' + pct(risk.p, 0) + '</b>P(&gt;100 days)</div></div>' +
        '<p class="pet-desc">' + esc(pet.Description) + '</p>' +
        '<div class="pet-progress"><div class="bar' + (full ? ' full' : '') + '"><span style="width:' + (progress * 100).toFixed(0) + '%"></span></div>' +
          '<div class="progress-meta"><span><strong>' + rm0(raised) + '</strong> of ' + rm0(pet.goal) + '</span><span>' + (full ? 'Funded' : rm0(remaining) + ' to go · ' + petCareDays(pet.id).toFixed(1) + ' care days') + '</span></div></div>' +
        toGo +
        '<div class="pet-actions">' + actions +
          '<button type="button" class="btn btn-ghost btn-sm" data-pf="open-detail" data-pet="' + esc(pet.id) + '">Details</button>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  function petsSectionHtml() {
    const s = state();
    const filter = s.filters.petBand || 'all';
    const order = { high: 0, watch: 1, low: 2 };
    const sorted = s.pets.slice().sort((a, b) => {
      if (a.adopted !== b.adopted) return a.adopted ? 1 : -1;
      if (petGoalMet(a) !== petGoalMet(b)) return petGoalMet(a) ? 1 : -1;
      const ra = petRisk(a).p, rb = petRisk(b).p;
      return (rb - ra) || ((b.daysWaiting || 0) - (a.daysWaiting || 0));
    });
    const filtered = sorted.filter((p) => {
      if (filter === 'all') return true;
      if (filter === 'adopted') return p.adopted;
      if (p.adopted) return false;
      return petRisk(p).band === filter;
    });
    const count = (f) => sorted.filter((p) => f === 'all' ? true : (f === 'adopted' ? p.adopted : (!p.adopted && petRisk(p).band === f))).length;
    const chip = (f, label) => '<button type="button" class="chip-btn' + (filter === f ? ' active' : '') + '" data-pf="filter-band" data-band="' + f + '" aria-pressed="' + (filter === f) + '">' + label + ' <span class="muted">' + count(f) + '</span></button>';
    return '<section class="section" id="petGrid">' +
      '<div class="section-head"><div><span class="kicker">Waiting for a moment</span><h2>Meet the rescue pets.</h2><p>Every pet here is a synthetic demo profile built on the PetFinder.my schema. The risk score estimates how likely a pet is to still be waiting after 100 days — it decides who gets attention first, never who deserves a home.</p></div></div>' +
      '<div class="filter-row">' + chip('all', 'All pets') + chip('high', 'High priority') + chip('watch', 'Watch') + chip('low', 'Steady') + chip('adopted', 'Adopted') +
        '<span class="filter-note">Sorted by model risk. Campaigns that reach their goal stay visible and overflow to the next pet.</span></div>' +
      '<div class="pet-grid">' + filtered.map(petCardHtml).join('') + '</div>' +
      (filtered.length ? '' : '<div class="panel empty-state">No pets in this filter yet. Try “All pets”.</div>') +
    '</section>';
  }

  function explainerHtml() {
    const persona = currentPersona();
    return '<section class="section">' +
      '<div class="two-col">' +
        '<div class="panel"><div class="panel-head"><div><span class="kicker no-line">Why this ask?</span><h2 style="font-family:var(--font-display);font-size:28px;margin-top:4px">The price of a moment is personal.</h2></div></div>' +
          '<p class="small" style="color:var(--ink-soft);line-height:1.55">A first-time visitor is not asked for RM50. A champion who gives monthly is not asked for RM5. PawFund estimates how likely each supporter is to say yes at RM5, 10, 20 or 50 and picks the amount with the highest <strong>expected net</strong> — conversion probability × the amount left after payment fees.</p>' +
          '<div class="callout mt-16"><strong>Same care, different ask.</strong> For ' + esc(persona.name) + ' and ' + esc((petById('luna') || state().pets[0]).Name) + ', the policy currently suggests <strong>' + rm0(nextAskCopy(persona, petById('luna') || state().pets[0], 'virtual_care').rec.best) + '</strong>. Switch persona above or open the Model Lab to see all four arms and the evaluation behind them.</div>' +
          '<p class="modal-footnote">The next-ask model is trained on a documented synthetic donor log. It is a scenario estimate, not field evidence, and uses no sensitive personal attributes. A pilot A/B test is the next step.</p>' +
          '<a class="btn btn-ghost btn-sm mt-12" href="#lab" data-pf="go-lab">Open the Model Lab ' + IC.arrow + '</a>' +
        '</div>' +
        '<div class="panel"><div class="panel-head"><div><span class="kicker no-line">Guardrails</span><h2 style="font-family:var(--font-display);font-size:28px;margin-top:4px">Fundraising that stays kind.</h2></div></div>' +
          '<div class="guard-grid" style="grid-template-columns:1fr">' +
            '<div class="guard-card"><span class="guard-ico">' + IC.heart + '</span><div><strong>No pressure, no dark patterns</strong><p>Fee top-up and PawPal are opt-in and unticked by default for new supporters. Any amount from RM5 to RM50 can be chosen.</p></div></div>' +
            '<div class="guard-card"><span class="guard-ico">' + IC.clock + '</span><div><strong>At most one nudge a day, four a week</strong><p>Quiet mode pauses all proactive prompts. The ask only appears when you start a care moment.</p></div></div>' +
            '<div class="guard-card"><span class="guard-ico">' + IC.shield + '</span><div><strong>Verified shelters, RM0 platform cut</strong><p>Gifts go to verified shelter accounts. PawFund keeps nothing from donations; optional paid tools and sponsorship cover costs.</p></div></div>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</section>';
  }

  function renderGive() {
    return heroHtml() + howStripHtml() + snapshotHtml() + petsSectionHtml() + explainerHtml();
  }

  function bindGive() {
    const quiet = document.getElementById('quietToggle');
    if (quiet) quiet.addEventListener('change', () => {
      const s = state(); s.quietMode = quiet.checked; save(); rerender();
      toast(quiet.checked ? 'Quiet mode is on — no proactive nudges or reminders.' : 'Quiet mode is off — nudges are capped at one a day and four a week.');
    });
  }

  PF.views.give = { render: renderGive, afterRender: bindGive };

  // ---------- persona / favourite helpers ----------
  function switchPersona(id) {
    const p = PF.personaById(id);
    if (!p) return;
    const s = state(); s.personaId = id; save(); rerender();
    toast('Now exploring as ' + p.name + ' — ' + p.tagline + '. The next-ask policy has adapted.');
  }
  function toggleFavorite(petId, silent) {
    const persona = currentPersona();
    const pet = petById(petId);
    if (!pet) return;
    const idx = persona.favorites.indexOf(petId);
    if (idx >= 0) {
      persona.favorites.splice(idx, 1);
      if (!silent) toast(pet.Name + ' removed from your favourites.');
    } else {
      persona.favorites.push(petId);
      recordMoment(persona.id, petId, 'favorite');
      if (!silent) toast(pet.Name + ' saved to ' + persona.name + '’s favourites.');
    }
    save();
    if (!silent) rerender();
  }

  // ---------- pet detail ----------
  function detailHtml(pet) {
    const risk = petRisk(pet);
    const shelter = shelterById(pet.shelterId);
    const raised = petRaised(pet.id);
    const remaining = petRemaining(pet);
    const full = petGoalMet(pet);
    const progress = clamp(raised / pet.goal, 0, 1);
    const pos = risk.contributions.filter((c) => c.contrib > 0).slice(0, 4);
    const neg = risk.contributions.filter((c) => c.contrib < 0).slice(0, 4);
    const maxAbs = Math.max(0.001, ...risk.contributions.slice(0, 8).map((c) => Math.abs(c.contrib)));
    const driverRow = (c) => '<div class="driver-item"><div class="driver-row"><span>' + esc(c.label) + '</span><b>' + (c.contrib > 0 ? '+' : '−') + Math.abs(c.contrib).toFixed(2) + ' log-odds</b></div><div class="driver-bar' + (c.contrib < 0 ? ' neg' : '') + '"><i style="width:' + (Math.abs(c.contrib) / maxAbs * 100).toFixed(0) + '%"></i></div></div>';
    return '<div class="modal-pad">' +
      '<div class="detail-top">' +
        '<div class="detail-art">' + petArt(pet) + '</div>' +
        '<div><h2>' + esc(pet.Name) + '</h2><div class="pet-meta">' + speciesName(pet.Type) + ' · ' + ageLabel(pet.Age) + ' · ' + esc(breedName(pet.Breed1)) + (pet.mixed ? ' mix' : '') + '</div><div class="fine">' + esc(shelter.name) + ' · ' + esc(shelter.city) + ', ' + esc(shelter.stateName) + ' · Day ' + esc(pet.daysWaiting) + ' waiting</div>' +
          '<div class="detail-risk-row"><span class="detail-risk-num">' + pct(risk.p, 0) + '</span><span class="badge badge-' + risk.band + '">' + BAND_LABEL[risk.band] + '</span><span class="fine">est. chance of waiting &gt;100 days</span></div>' +
        '</div>' +
      '</div>' +
      '<p class="detail-desc">' + esc(pet.Description) + '</p>' +
      '<div class="detail-section-title">Campaign</div>' +
      '<div class="detail-progress"><div class="bar' + (full ? ' full' : '') + '"><span style="width:' + (progress * 100).toFixed(0) + '%"></span></div><div class="progress-meta"><span><strong>' + rm0(raised) + '</strong> raised of ' + rm0(pet.goal) + '</span><span>' + (full ? 'Goal met — gifts overflow' : rm0(remaining) + ' to go') + ' · ' + pet.daysWaiting + ' days waiting</span></div></div>' +
      '<div class="detail-section-title">What moves this score?</div>' +
      '<div class="driver-cols">' +
        '<div><h4>Raises estimated risk</h4>' + (pos.length ? pos.map(driverRow).join('') : '<p class="fine">No positive drivers above threshold.</p>') + '</div>' +
        '<div><h4>Lowers estimated risk</h4>' + (neg.length ? neg.map(driverRow).join('') : '<p class="fine">No negative drivers above threshold.</p>') + '</div>' +
      '</div>' +
      '<div class="detail-note"><strong>How to read this:</strong> these are log-odds contributions from a logistic model trained on 14,993 historical PetFinder.my listings (out-of-fold AUC 0.75, calibration error 1.1%). They describe associations learned from past listings. A high score means “give this pet extra attention and a share”, never “this pet is unadoptable”. Medical notes are care information, not a diagnosis.</div>' +
      '<div class="detail-note"><strong>Fairness check:</strong> older pets and pets with special care needs score higher because they historically waited longer. The model is used only to prioritise review and fundraising — never to deny an adoption application.</div>' +
      '<div class="modal-actions">' +
        (pet.adopted ? '<span class="badge badge-teal">Adopted — this campaign is closed</span>' : '<button type="button" class="btn btn-primary" data-pf="open-care" data-pet="' + esc(pet.id) + '">' + IC.heart + ' Care for ' + esc(pet.Name) + '</button>') +
        '<button type="button" class="btn btn-ghost" data-pf="visit-shelter" data-shelter="' + esc(pet.shelterId) + '">Visit ' + esc(shelter.short) + ' console</button>' +
        (pet.adopted ? '' : '<button type="button" class="btn btn-ghost" data-pf="toggle-fav" data-pet="' + esc(pet.id) + '">' + IC.heart + ' Favourite</button>') +
      '</div>' +
    '</div>';
  }
  function openDetail(petId) {
    const pet = petById(petId);
    if (!pet) return;
    detailPetId = petId;
    openModal(detailHtml(pet), { label: pet.Name + ' details', wide: true });
  }

  // ---------- care flow ----------
  function ensureAsk() {
    const pet = petById(care.petId);
    const persona = currentPersona();
    const rec = recommendFor(persona, pet, care.action || 'virtual_care');
    care.rec = rec;
    if (!care.ask) care.ask = rec.best;
    if (rec.arms.every((a) => a.arm !== care.ask)) care.ask = rec.best;
    return rec;
  }

  function openCare(petId, opts) {
    const pet = petById(petId) || priorityQueue()[0] || state().pets[0];
    if (!pet) return;
    if (pet.adopted) { toast(pet.Name + ' has already been adopted. Meet another pet!'); return; }
    const persona = currentPersona();
    clearTimeout(payTimer);
    care = {
      petId: pet.id, step: 1, action: null, ask: null, method: 'fpx', topUp: false,
      pawpal: !!(persona.pawpal && persona.pawpal.active), anonymous: false,
      donorName: persona.name, quizAnswer: null, copied: false, processing: false,
      receipt: null, logged: {}, from: (opts && opts.from) || 'give'
    };
    openModal(renderCare(), { label: 'Care moment for ' + pet.Name });
  }
  function openCareStep(step) {
    if (!care) return;
    care.step = step;
    if (step === 3) ensureAsk();
    setModal(renderCare(), { label: 'Care moment for ' + petById(care.petId).Name });
  }

  function careHeroHtml(pet) {
    const shelter = shelterById(pet.shelterId);
    return '<div class="care-hero">' + petArt(pet) +
      '<div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(255,253,248,.08) 30%,rgba(255,253,248,.9))"></div>' +
      '<div class="care-hero-info"><span class="kicker no-line">Care moment · ' + esc(shelter.short) + '</span><h2>' + esc(pet.Name) + '</h2><p>' + speciesName(pet.Type) + ' · ' + ageLabel(pet.Age) + ' · Day ' + pet.daysWaiting + ' waiting</p></div></div>';
  }

  function careStepOne(pet) {
    const persona = currentPersona();
    const isFav = persona.favorites.indexOf(pet.id) !== -1;
    const option = (action, icoClass, ico, title, copy) =>
      '<button type="button" class="action-card" data-pf="care-action" data-care-action="' + action + '"><span class="action-ico ' + icoClass + '">' + ico + '</span><span><strong>' + title + '</strong><span>' + copy + '</span></span></button>';
    return '<div class="care-body">' +
      '<div class="step-track" aria-hidden="true"><span class="step-pip on"></span><span class="step-pip"></span><span class="step-pip"></span><span class="step-pip"></span></div>' +
      '<h3>Give ' + esc(pet.Name) + ' a small moment of care.</h3>' +
      '<p class="lede">Pick one thing. It takes seconds, costs nothing, and helps ' + esc(pet.Name) + ' get seen. You can choose whether to give afterwards — no pressure.</p>' +
      '<div class="action-grid">' +
        option('virtual_care', 'ico-coral', IC.heart, 'Send a little comfort', 'A gentle virtual cuddle for ' + esc(pet.Name) + '.') +
        option('quiz', 'ico-gold', IC.sparkle, 'Learn what ' + esc(pet.Name) + ' needs', 'A quick quiz written from the shelter’s notes.') +
        option('share', 'ico-teal', IC.share, 'Share ' + esc(pet.Name) + '’s story', 'Copy a short message for your feed or chat.') +
        option('favorite', 'ico-sand', isFav ? IC.heartFill : IC.heart, isFav ? 'Already in your favourites' : 'Save to favourites', 'Keep ' + esc(pet.Name) + ' on your radar for later.') +
      '</div>' +
      '<p class="modal-footnote">A care moment is logged only in this browser so you can see how the next-ask model responds. No account, email or phone number is needed.</p>' +
    '</div>';
  }

  function careStepTwo(pet) {
    const persona = currentPersona();
    const act = care.action;
    let content = '';
    if (act === 'virtual_care') {
      content = '<div class="moment-stage">' + petArt(pet) +
          '<span class="heart-float" style="left:22%;top:18%">' + IC.heartFill + '</span><span class="heart-float h2" style="right:20%;top:24%">' + IC.heartFill + '</span><span class="heart-float h3" style="left:50%;top:12%">' + IC.heartFill + '</span>' +
          '<div class="moment-caption">You sent ' + esc(pet.Name) + ' a gentle cuddle. ' + esc(pet.Name) + ' feels a little less alone today — and your moment is logged.</div>' +
        '</div>';
    } else if (act === 'quiz') {
      const quiz = pet.quiz || D.quizGeneric;
      const answered = care.quizAnswer !== null;
      const correct = answered && Number(care.quizAnswer) === Number(quiz.answer);
      content = '<div class="quiz-box"><h4>' + esc(quiz.q) + '</h4>' +
        quiz.options.map((opt, i) => {
          let cls = '';
          if (answered) {
            if (i === Number(quiz.answer)) cls = ' correct';
            else if (i === Number(care.quizAnswer)) cls = ' wrong';
          }
          return '<button type="button" class="quiz-option' + cls + '" data-pf="quiz-option" data-index="' + i + '"' + (answered ? ' disabled' : '') + '>' + esc(opt) + '</button>';
        }).join('') +
        (answered ? '<p class="quiz-feedback">' + (correct ? 'That’s right. ' : 'Not quite — the answer is highlighted. ') + 'Taking the quiz is a care moment in itself; you can also send a gift if you’d like.</p>' : '<p class="quiz-feedback">Choose an answer to continue. There is no score — it just helps you understand ' + esc(pet.Name) + '.</p>') +
        '</div>';
    } else if (act === 'share') {
      const shelter = shelterById(pet.shelterId);
      const msg = shareMessage(pet, shelter);
      content = '<div class="share-box"><p id="shareText">' + esc(msg) + '</p>' +
        '<div class="modal-actions"><button type="button" class="btn btn-teal btn-sm" data-pf="care-copy">' + IC.copy + (care.copied ? ' Copied!' : ' Copy message') + '</button>' +
        '<span class="fine">' + (care.copied ? 'Message copied — share it wherever you like.' : 'Copying logs a share moment. No post is made on your behalf.') + '</span></div></div>';
    } else if (act === 'favorite') {
      content = '<div class="moment-stage">' + petArt(pet) +
          '<div class="moment-caption">' + esc(pet.Name) + ' is in ' + esc(persona.name) + '’s favourites. You can come back to this campaign any time.</div>' +
        '</div>';
    }
    return '<div class="care-body">' +
      '<div class="step-track" aria-hidden="true"><span class="step-pip on"></span><span class="step-pip on"></span><span class="step-pip"></span><span class="step-pip"></span></div>' +
      '<h3>' + (act === 'virtual_care' ? 'A little comfort, sent.' : act === 'quiz' ? 'What does ' + esc(pet.Name) + ' need?' : act === 'share' ? 'Help ' + esc(pet.Name) + ' get seen.' : 'Saved to your favourites.') + '</h3>' +
      '<p class="lede">' + (act === 'virtual_care' ? 'That took a second and cost nothing. If you’d like, here’s a suggested gift to turn the moment into real care.' : act === 'quiz' ? 'Understanding a pet’s needs is the first step to a good match. Ready to turn the moment into care?' : act === 'share' ? 'A share widens the circle of people who might adopt, foster or give. Ready to add a small gift?' : 'Keeping a pet on your radar matters. Ready to turn the moment into care?') + '</p>' +
      content +
      '<div class="modal-actions">' +
        '<button type="button" class="btn btn-ghost" data-pf="care-step" data-step="1">← Another moment</button>' +
        '<button type="button" class="btn btn-primary" data-pf="care-to-ask">' + (act === 'quiz' && care.quizAnswer === null ? 'Skip to suggested gift ' : 'See suggested gift ') + IC.arrow + '</button>' +
      '</div>' +
      '<p class="modal-footnote">No gift is expected. The next step shows the suggested amount and exactly how it was chosen — you can choose RM5 or close the window.</p>' +
    '</div>';
  }

  function shareMessage(pet, shelter) {
    const days = Number(pet.daysWaiting) || 0;
    return pet.Name + ' has been waiting ' + days + ' days at ' + (shelter ? shelter.name : 'a rescue shelter') + '. I just sent a little care moment — a few ringgit becomes food, vet care and a better chance of being seen. Meet ' + pet.Name + ' and other rescue pets at petfinder.my. (Shared from the PawFund demo.)';
  }

  function careStepThree(pet) {
    const persona = currentPersona();
    const rec = ensureAsk();
    const best = rec.bestRow;
    const chosen = rec.arms.find((a) => a.arm === care.ask) || best;
    const maxEv = Math.max.apply(null, rec.arms.map((a) => a.ev).concat([0.0001]));
    const rows = rec.arms.map((a) =>
      '<tr class="' + (a.arm === rec.best ? 'highlight-row' : '') + '"><td><strong>' + rm0(a.arm) + '</strong>' + (a.arm === rec.best ? ' <span class="badge badge-high">Suggested</span>' : '') + '</td><td class="num">' + pct(a.p, 1) + '</td><td class="num">' + rm(a.net) + '</td><td class="num">' + rm(a.ev) + '<div class="mini-ev-bar"><i style="width:' + (a.ev / maxEv * 100).toFixed(0) + '%"></i></div></td></tr>'
    ).join('');
    const amountBtn = (a) => {
      const careDays = (E.netRevenueForAsk(a) / D.feeRules.dailyCareCost).toFixed(1);
      return '<button type="button" class="amount-btn' + (a === rec.best ? ' recommended' : '') + '" data-pf="care-ask" data-ask="' + a + '" aria-pressed="' + (a === care.ask) + '" style="' + (a === care.ask ? 'outline:2px solid var(--ink);outline-offset:1px' : '') + '"><b>' + rm0(a) + '</b><small>about ' + careDays + ' care days</small></button>';
    };
    const m = momentLabel(care.action);
    return '<div class="care-body">' +
      '<div class="step-track" aria-hidden="true"><span class="step-pip on"></span><span class="step-pip on"></span><span class="step-pip on"></span><span class="step-pip"></span></div>' +
      '<h3>A small ask for ' + esc(pet.Name) + '.</h3>' +
      '<p class="lede">' + esc(persona.name) + ' just did a ' + esc(m.toLowerCase()) + ' for ' + esc(pet.Name) + '. Based on that moment and ' + esc(persona.name) + '’s giving profile, here is the suggested amount. Any of the four is fine.</p>' +
      '<div class="ask-hero">' +
        '<span class="ribbon">Suggested for ' + esc(persona.name) + ' · ' + esc(SEG_LABEL[persona.segment] || 'supporter') + '</span>' +
        '<div class="ask-hero-row"><div class="ask-amount">' + rm0(care.ask) + '</div><p class="ask-copy">' + whyAskText(persona, pet, care.ask, rec) + '</p></div>' +
        '<div class="amount-grid">' + rec.arms.map((a) => amountBtn(a.arm)).join('') + '</div>' +
      '</div>' +
      '<details class="why-box"><summary>Why ' + rm0(rec.best) + '? See the expected-value calculation</summary><div class="why-inner">' +
        '<p>The policy scores how likely ' + esc(persona.name) + ' is to give at each amount, multiplies by the net amount after typical payment fees, and picks the highest expected net per moment. It uses giving history, recency, engagement, pet preference match and the pet’s priority score — nothing sensitive.</p>' +
        '<table class="mini-table"><thead><tr><th>Ask</th><th class="num">P(give)</th><th class="num">Net if given</th><th class="num">Expected net</th></tr></thead><tbody>' + rows + '</tbody></table>' +
        '<p>The chosen arm here is <strong>' + rm0(rec.best) + '</strong>. If you pick another amount, the checkout uses your choice — the model only suggests. These probabilities come from a synthetic donor log; see the Model Lab for IPS/DR evaluation and the pilot plan.</p>' +
        '<button type="button" class="text-btn" data-pf="care-view-lab">Open the Model Lab to inspect the policy ' + IC.arrow + '</button>' +
      '</div></details>' +
      (state().quietMode ? '<div class="quiet-note"><strong>Quiet mode is on.</strong> This ask appears only because you started a care moment. There will be no extra prompts or reminders.</div>' : '<div class="quiet-note"><strong>No pressure.</strong> One nudge a day is the limit, four a week. You can switch on Quiet mode from the Care Moments page at any time.</div>') +
      '<div class="modal-actions">' +
        '<button type="button" class="btn btn-ghost" data-pf="care-step" data-step="2">← Back to the moment</button>' +
        '<button type="button" class="btn btn-primary" data-pf="care-to-checkout">Continue with ' + rm0(care.ask) + ' ' + IC.arrow + '</button>' +
      '</div>' +
      '<p class="modal-footnote">Choosing a smaller amount does not reduce the care moment. The suggested amount is the one that maximises expected net in the synthetic evaluation — not a judgement about you.</p>' +
    '</div>';
  }

  function momentLabel(action) {
    if (action === 'virtual_care') return 'virtual cuddle';
    if (action === 'quiz') return 'pet quiz';
    if (action === 'share') return 'story share';
    if (action === 'favorite') return 'favourite';
    return 'care moment';
  }

  function overflowHtml(pet, preview, ask) {
    const allocs = preview.allocations;
    const nonTarget = allocs.filter((a) => a.petId !== pet.id);
    if (preview.fallback) return '<div class="overflow-note"><strong>Every open campaign is funded.</strong> Your gift becomes a general care-fund contribution for ' + esc((shelterById(pet.shelterId) || {}).short || 'the shelter') + ', recorded on ' + esc(pet.Name) + '’s campaign ledger.</div>';
    if (nonTarget.length) {
      const first = nonTarget[0];
      const primary = allocs.find((a) => a.petId === pet.id);
      if (primary) return '<div class="overflow-note"><strong>Your gift fills ' + esc(pet.Name) + '’s campaign and overflows.</strong> ' + rm0(primary.amount) + ' completes ' + esc(pet.Name) + ' (goal ' + rm0(pet.goal) + '); ' + rm0(first.amount) + ' flows to <strong>' + esc(first.petName) + '</strong>, the next overlooked pet in the priority queue.</div>';
      return '<div class="overflow-note"><strong>' + esc(pet.Name) + '’s campaign is already fully funded.</strong> Your whole ' + rm0(ask) + ' flows to <strong>' + esc(first.petName) + '</strong>, the next overlooked pet in the priority queue.</div>';
    }
    if (petGoalMet(pet)) return '<div class="overflow-note"><strong>This campaign is fully funded.</strong> The next open campaign in the queue will receive your gift.</div>';
    return '';
  }

  function careStepFour(pet) {
    const persona = currentPersona();
    const ask = care.ask;
    const preview = planAllocation(pet.id, ask);
    const calc = calcNet(ask, care.method, care.topUp);
    const shelter = shelterById(pet.shelterId);
    const daily = D.feeRules.dailyCareCost;
    const netNow = care.topUp ? ask : round2(ask - calc.fee);
    const methodName = care.method === 'fpx' ? 'FPX online banking' : 'Debit / credit card';
    const payLabel = care.method === 'fpx' ? 'FPX' : 'card';
    const activePP = !!(persona.pawpal && persona.pawpal.active);
    return '<div class="care-body">' +
      '<div class="step-track" aria-hidden="true"><span class="step-pip on"></span><span class="step-pip on"></span><span class="step-pip on"></span><span class="step-pip on"></span></div>' +
      '<h3>Sandbox checkout.</h3>' +
      '<p class="lede">One last look before the simulated payment. No real money moves and no card or bank credentials are collected.</p>' +
      '<div class="checkout-pet">' +
        '<span class="avatar" style="width:46px;height:46px">' + petArt(pet) + '</span>' +
        '<div><b>' + esc(pet.Name) + '</b><small>' + esc(shelter.name) + ' · ' + rm0(petRaised(pet.id)) + ' raised of ' + rm0(pet.goal) + '</small></div>' +
        '<span class="amount-tag">' + rm0(ask) + '</span>' +
      '</div>' +
      overflowHtml(pet, preview, ask) +
      '<div class="checkout-section"><div class="sec-label">1 · Payment method (simulated)</div>' +
        '<div class="method-grid">' +
          '<label class="method-option"><input type="radio" name="payMethod" value="fpx"' + (care.method === 'fpx' ? ' checked' : '') + '><span><strong>FPX online banking</strong><small>Flat fee RM1.25 + 8% SST = RM1.35. Used in 80% of simulated gifts.</small></span></label>' +
          '<label class="method-option"><input type="radio" name="payMethod" value="card"' + (care.method === 'card' ? ' checked' : '') + '><span><strong>Debit / credit card</strong><small>1.8% + 8% SST = 1.944%. Used in 20% of simulated gifts.</small></span></label>' +
        '</div>' +
      '</div>' +
      '<label class="toggle-row"><input type="checkbox" id="topUpToggle"' + (care.topUp ? ' checked' : '') + '><span><strong>Add ' + rm(calc.fee) + ' to cover the processing fee</strong><small>' + (care.topUp ? 'Yes — ' + esc(shelter.short) + ' receives the full ' + rm(ask) + '. You pay ' + rm(ask + calc.fee) + ' in the sandbox.' : 'Optional and off by default. Without it, ' + rm(calc.fee) + ' is deducted and ' + esc(shelter.short) + ' receives ' + rm(ask - calc.fee) + '.') + '</small></span></label>' +
      '<label class="toggle-row"><input type="checkbox" id="pawpalToggle"' + (care.pawpal ? ' checked' : '') + '><span><strong>' + (activePP ? 'Keep PawPal active and set it to ' + rm0(ask) + '/month' : 'Make this a monthly PawPal of ' + rm0(ask) + '/month') + '</strong><small>' + (activePP ? 'You can update or cancel your existing PawPal at any time. ' : 'Optional and off by default. ') + 'A simulated recurring gift for ' + esc(pet.Name) + '; you can run the next renewal or cancel it later.</small></span></label>' +
      '<div class="checkout-section"><div class="sec-label">2 · Receipt name</div>' +
        '<div class="form-field"><label for="donorName">Display name on the receipt and shelter ledger</label><input type="text" id="donorName" maxlength="40" value="' + esc(care.donorName) + '" autocomplete="off" spellcheck="false"></div>' +
        '<label class="inline-check"><input type="checkbox" id="anonToggle"' + (care.anonymous ? ' checked' : '') + '> Give anonymously (show “Anonymous” on the ledger)</label>' +
      '</div>' +
      '<div class="breakdown">' +
        '<div class="b-row"><span>Gift amount to ' + esc(pet.Name) + '’s campaign</span><span>' + rm(ask) + '</span></div>' +
        '<div class="b-row"><span>Processing fee (' + methodName + ')</span><span class="minus">' + (care.topUp ? 'covered by you' : '− ' + rm(calc.fee)) + '</span></div>' +
        (care.topUp ? '<div class="b-row"><span>Fee top-up added to your payment</span><span>+' + rm(calc.fee) + '</span></div>' : '') +
        '<div class="b-row total"><span>You pay (sandbox)</span><span>' + rm(calc.donorPays) + '</span></div>' +
        '<div class="b-row net"><span>' + esc(shelter.short) + ' receives</span><span>' + rm(netNow) + '</span></div>' +
        '<div class="b-row"><span>PawFund keeps from gifts</span><span>RM0.00</span></div>' +
        '<div class="b-row"><span>Care days funded at RM5/day</span><span>' + (netNow / daily).toFixed(1) + ' care days</span></div>' +
      '</div>' +
      '<div class="sandbox-checkout-note"><strong>Sandbox only.</strong> Clicking the button below does not contact a bank or payment processor. It writes a receipt and ledger entries to this browser’s local storage so you can inspect the money flow in the Shelter Console.</div>' +
      '<button type="button" class="btn btn-primary btn-lg pay-btn" data-pf="care-pay"' + (care.processing ? ' disabled' : '') + '>' + (care.processing ? '<span class="spinner" aria-hidden="true"></span> Simulating ' + payLabel + ' payment…' : 'Simulate ' + rm(calc.donorPays) + ' ' + payLabel + ' payment') + '</button>' +
      '<div class="modal-actions">' +
        '<button type="button" class="btn btn-ghost btn-sm" data-pf="care-step" data-step="3"' + (care.processing ? ' disabled' : '') + '>← Change amount</button>' +
        '<span class="fine">' + (care.pawpal ? 'PawPal will be active at ' + rm0(ask) + '/month after payment.' : (activePP ? 'Your existing PawPal will be cancelled if you pay with this box unticked.' : 'No recurring gift will be created.')) + '</span>' +
      '</div>' +
    '</div>';
  }

  function careReceiptView(receipt, from) {
    const s = state();
    const first = receipt.allocations[0];
    const primary = receipt.allocations.find((a) => a.petId === receipt.requestedPetId) || null;
    const others = receipt.allocations.filter((a) => a.petId !== receipt.requestedPetId);
    const fundAlloc = receipt.allocations.find((a) => a.reason === 'shelter-fund');
    let callout = '';
    if (fundAlloc && receipt.allocations.length >= 1) {
      callout = '<div class="receipt-callout"><strong>All open campaigns are funded.</strong> ' + (others.length || primary ? 'The extra ' + rm(fundAlloc.amount) + ' goes to ' + esc((shelterById(fundAlloc.shelterId) || {}).name || 'the shelter') + '’s general care fund, recorded against ' + esc(fundAlloc.petName) + '’s campaign.' : 'Your gift goes to ' + esc((shelterById(fundAlloc.shelterId) || {}).name || 'the shelter') + '’s general care fund.') + '</div>';
    } else if (others.length) {
      if (primary) callout = '<div class="receipt-callout"><strong>Your gift filled ' + esc(primary.petName) + '’s campaign.</strong> ' + others.map((a) => rm(a.amount) + ' overflowed to <strong>' + esc(a.petName) + '</strong>').join(', ') + ' — the next overlooked pet in the priority queue.</div>';
      else callout = '<div class="receipt-callout"><strong>' + esc(receipt.requestedPetName || 'That campaign') + ' was already fully funded.</strong> Your gift went to <strong>' + esc(first.petName) + '</strong>, the next overlooked pet in the priority queue.</div>';
    } else if (receipt.requestedPetId && first.petId !== receipt.requestedPetId) {
      callout = '<div class="receipt-callout"><strong>' + esc(receipt.requestedPetName || 'That campaign') + ' was already fully funded.</strong> Your gift went to <strong>' + esc(first.petName) + '</strong>, the next overlooked pet in the priority queue.</div>';
    }
    const allocRows = receipt.allocations.map((a) => {
      const reason = a.reason === 'overflow' ? 'Overflow — next in the priority queue' : a.reason === 'shelter-fund' ? 'General care fund' : (a.petId === receipt.requestedPetId ? 'Primary campaign' : 'Next priority campaign');
      return '<div class="alloc-item"><div><b style="display:block">' + esc(a.petName) + '</b><small>' + esc(reason) + ' · ' + rm(a.amount) + ' gift · ' + rm(a.net) + ' net</small></div><b>' + rm(a.amount) + '</b></div>';
    }).join('');
    const methodText = receipt.method === 'fpx' ? 'FPX online banking (sandbox)' : 'Card (sandbox)';
    const ppPet = receipt.pawpal ? (petById(receipt.pawpalPetId) || first) : null;
    const ppCallout = receipt.pawpal
      ? '<div class="receipt-callout"><strong>PawPal is active.</strong> ' + rm0(receipt.pawpalAmount) + '/month for ' + esc(ppPet ? ppPet.Name : 'the next overlooked pet') + '. The next sandbox renewal is scheduled in 30 days' + (from === 'snapshot' || receipt.renewal ? '.' : ' — or run it now.') + (receipt.renewal ? '' : '') + '</div>'
      : '';
    return '<div class="modal-pad"><div class="receipt-wrap">' +
      '<div class="receipt-check">' + IC.check + '</div>' +
      '<h2>' + (receipt.renewal ? 'PawPal renewal simulated.' : 'Thank you, ' + esc(receipt.anonymous ? 'friend' : (receipt.donor || 'friend').split(' ')[0]) + '.') + '</h2>' +
      '<p>' + (receipt.renewal ? 'Your monthly sandbox gift has been renewed and recorded.' : 'Your sandbox gift is recorded. Here is exactly where it goes.') + '</p>' +
      '<div class="receipt-box">' +
        '<div class="receipt-top"><span class="fine"><strong>Sandbox receipt</strong> · ' + dateLong(receipt.ts) + '</span><span class="receipt-id">' + esc(receipt.receipt) + '</span></div>' +
        '<div class="b-row"><span>Supporter</span><span>' + esc(receipt.donor) + '</span></div>' +
        '<div class="b-row"><span>Method</span><span>' + methodText + '</span></div>' +
        allocRows +
        '<div class="b-row"><span>Gift amount</span><span>' + rm(receipt.amount) + '</span></div>' +
        '<div class="b-row"><span>Processing fee</span><span class="minus">' + (receipt.topUp ? 'covered by donor (+' + rm(receipt.fee) + ')' : '− ' + rm(receipt.fee)) + '</span></div>' +
        '<div class="b-row total"><span>You paid (sandbox)</span><span>' + rm(receipt.donorPays) + '</span></div>' +
        '<div class="b-row net"><span>Shelters receive (net)</span><span>' + rm(receipt.net) + '</span></div>' +
        '<div class="b-row"><span>PawFund keeps</span><span>RM0.00</span></div>' +
      '</div>' +
      callout + ppCallout +
      '<div class="receipt-impact"><span class="impact-chip">' + receipt.careDays.toFixed(1) + ' care days funded</span><span class="impact-chip">RM0 platform fee</span><span class="impact-chip">' + esc((shelterById(first.shelterId) || {}).short || 'Verified shelter') + ' ledger updated</span>' + (receipt.pawpal ? '<span class="impact-chip">PawPal ' + rm0(receipt.pawpalAmount) + '/mo</span>' : '') + '</div>' +
      '<div><span class="receipt-stamp">Sandbox receipt · not a real payment</span></div>' +
      '<div class="modal-actions" style="justify-content:center">' +
        '<button type="button" class="btn btn-dark" data-pf="care-done">Done</button>' +
        (receipt.pawpal && !receipt.renewal ? '<button type="button" class="btn btn-teal" data-pf="care-run-renewal">' + IC.refresh + ' Run next PawPal renewal now</button>' : '') +
        '<button type="button" class="btn btn-ghost" data-pf="care-view-shelter" data-shelter="' + esc(first.shelterId) + '">Open Shelter Console ' + IC.arrow + '</button>' +
      '</div>' +
      '<p class="modal-footnote">This receipt lives only in this browser. Closing or resetting the demo removes it. The ledger entries are visible in the Shelter Console and feed the unit-economics snapshot.</p>' +
    '</div></div>';
  }

  function renderCare() {
    if (!care) return '';
    if (care.receipt) return careReceiptView(care.receipt, care.from);
    const pet = petById(care.petId);
    if (!pet) return '<div class="modal-pad">This pet is no longer available.</div>';
    let stepHtml;
    if (care.step === 1) stepHtml = careStepOne(pet);
    else if (care.step === 2) stepHtml = careStepTwo(pet);
    else if (care.step === 3) stepHtml = careStepThree(pet);
    else stepHtml = careStepFour(pet);
    return careHeroHtml(pet) + stepHtml;
  }

  function syncCareControls() {
    if (!care) return;
    const root = document.getElementById('modalRoot');
    const method = root.querySelector('input[name="payMethod"]:checked');
    if (method) care.method = method.value;
    const top = root.querySelector('#topUpToggle'); if (top) care.topUp = top.checked;
    const pp = root.querySelector('#pawpalToggle'); if (pp) care.pawpal = pp.checked;
    const anon = root.querySelector('#anonToggle'); if (anon) care.anonymous = anon.checked;
    const name = root.querySelector('#donorName'); if (name) care.donorName = name.value;
  }

  function rerenderCare() {
    if (!care) return;
    setModal(renderCare(), { label: care.receipt ? 'Sandbox receipt' : 'Care moment for ' + petById(care.petId).Name });
  }

  function startCareAction(action) {
    if (!care) return;
    const pet = petById(care.petId);
    care.action = action;
    if (action === 'virtual_care') {
      if (!care.logged.virtual_care) { recordMoment(currentPersona().id, pet.id, 'virtual_care'); care.logged.virtual_care = true; }
    } else if (action === 'favorite') {
      const persona = currentPersona();
      if (persona.favorites.indexOf(pet.id) === -1) {
        persona.favorites.push(pet.id);
        recordMoment(persona.id, pet.id, 'favorite'); care.logged.favorite = true;
        save();
      }
    }
    care.step = 2; care.quizAnswer = null; care.copied = false; care.ask = null;
    rerenderCare();
  }

  function answerQuiz(index) {
    if (!care || care.quizAnswer !== null) return;
    const pet = petById(care.petId);
    const persona = currentPersona();
    care.quizAnswer = index;
    if (!care.logged.quiz) { recordMoment(persona.id, pet.id, 'quiz'); care.logged.quiz = true; }
    rerenderCare();
  }

  async function copyShare() {
    if (!care) return;
    const pet = petById(care.petId);
    const shelter = shelterById(pet.shelterId);
    const ok = await copyText(shareMessage(pet, shelter));
    if (ok) {
      care.copied = true;
      const persona = currentPersona();
      if (!care.logged.share) { recordMoment(persona.id, pet.id, 'share'); care.logged.share = true; }
      toast('Share message copied — thank you for helping ' + pet.Name + ' get seen.');
    } else {
      toast('Copy did not work in this browser. Select the message text and copy it manually.');
    }
    rerenderCare();
  }

  function payNow() {
    if (!care || care.processing || !care.ask) return;
    syncCareControls();
    const pet = petById(care.petId);
    const persona = currentPersona();
    if (!pet) return;
    care.donorName = care.anonymous ? 'Anonymous' : ((care.donorName || '').trim() || persona.name);
    care.processing = true;
    rerenderCare();
    payTimer = setTimeout(() => {
      if (!care) return;
      try {
        const receipt = processDonation({
          personaId: persona.id, petId: pet.id, amount: care.ask, method: care.method, topUp: care.topUp,
          pawpal: care.pawpal, anonymous: care.anonymous, donorName: care.donorName,
          momentType: care.action || 'virtual_care'
        });
        care.receipt = receipt; care.processing = false;
        rerenderCare();
        rerender();
        toast('Sandbox payment recorded — ' + rm(receipt.net) + ' net for ' + (shelterById(receipt.allocations[0].shelterId) || {}).short + '.');
      } catch (err) {
        care.processing = false; rerenderCare();
        toast(err.message || 'Could not complete the sandbox payment.');
      }
    }, 650);
  }

  function showReceipt(receipt, from) {
    if (!receipt) return;
    clearTimeout(payTimer);
    care = {
      petId: (receipt.allocations[0] || {}).petId || state().pets[0].id, step: 5, receipt, from: from || 'snapshot',
      action: 'pawpal', ask: receipt.amount, method: receipt.method, topUp: receipt.topUp, pawpal: receipt.pawpal,
      anonymous: receipt.anonymous, donorName: receipt.donor, logged: {}
    };
    openModal(renderCare(), { label: 'Sandbox receipt' });
  }

  // ---------- delegated events ----------
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-pf]');
    if (!el) return;
    const act = el.getAttribute('data-pf');
    if (act === 'filter-band') {
      e.preventDefault();
      state().filters.petBand = el.getAttribute('data-band'); save(); rerender();
    } else if (act === 'open-care') {
      e.preventDefault(); openCare(el.getAttribute('data-pet'));
    } else if (act === 'open-detail') {
      e.preventDefault(); openDetail(el.getAttribute('data-pet'));
    } else if (act === 'toggle-fav') {
      e.preventDefault(); toggleFavorite(el.getAttribute('data-pet'));
    } else if (act === 'switch-persona') {
      e.preventDefault(); switchPersona(el.getAttribute('data-persona'));
    } else if (act === 'run-pawpal') {
      e.preventDefault();
      const persona = currentPersona();
      if (!persona.pawpal || !persona.pawpal.active) { toast('No active PawPal for ' + persona.name + '.'); return; }
      const receipt = runPawPalRenewal(persona.id);
      if (receipt) { rerender(); showReceipt(receipt, 'snapshot'); toast('PawPal renewal simulated for ' + persona.name + '.'); }
    } else if (act === 'reset-demo') {
      e.preventDefault(); PF.resetDemo();
    } else if (act === 'scroll-pets') {
      e.preventDefault();
      const target = document.getElementById('petGrid');
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' }); else location.hash = '#give';
    } else if (act === 'go-money') { e.preventDefault(); go('money'); }
    else if (act === 'go-lab') { e.preventDefault(); go('lab'); }
    else if (act === 'visit-shelter') {
      e.preventDefault(); const s = state(); s.shelterId = el.getAttribute('data-shelter'); save(); closeModal(); go('shelter');
    } else if (act === 'care-action') {
      e.preventDefault(); startCareAction(el.getAttribute('data-care-action'));
    } else if (act === 'quiz-option') {
      e.preventDefault(); answerQuiz(Number(el.getAttribute('data-index')));
    } else if (act === 'care-copy') {
      e.preventDefault(); copyShare();
    } else if (act === 'care-step') {
      e.preventDefault(); openCareStep(Number(el.getAttribute('data-step')));
    } else if (act === 'care-to-ask') {
      e.preventDefault(); openCareStep(3);
    } else if (act === 'care-ask') {
      e.preventDefault(); if (!care) return; care.ask = Number(el.getAttribute('data-ask')); rerenderCare();
    } else if (act === 'care-to-checkout') {
      e.preventDefault(); if (!care) return; syncCareControls(); care.step = 4; rerenderCare();
    } else if (act === 'care-pay') {
      e.preventDefault(); payNow();
    } else if (act === 'care-done') {
      e.preventDefault(); closeModal(); if (PF.state().route !== 'give') go('give'); else rerender();
    } else if (act === 'care-view-shelter' || act === 'care-view-lab') {
      e.preventDefault();
      if (act === 'care-view-shelter') {
        const sid = el.getAttribute('data-shelter') || (care && care.receipt ? care.receipt.allocations[0].shelterId : null);
        if (sid) { state().shelterId = sid; save(); }
        closeModal(); go('shelter');
      } else { closeModal(); go('lab'); }
    } else if (act === 'care-run-renewal') {
      e.preventDefault();
      if (!care || !care.receipt) return;
      const receipt = runPawPalRenewal(care.receipt.personaId);
      if (receipt) {
        care.receipt = receipt; care.petId = receipt.allocations[0].petId; care.from = 'renewal';
        rerenderCare(); rerender(); toast('PawPal renewal simulated — next renewal in 30 days.');
      } else { toast('This PawPal is no longer active.'); }
    }
  });

  document.addEventListener('change', (e) => {
    const t = e.target;
    if (!care || !t || !t.closest || !t.closest('#modalRoot')) return;
    if (t.name === 'payMethod' || t.id === 'topUpToggle' || t.id === 'pawpalToggle' || t.id === 'anonToggle' || t.id === 'donorName') {
      syncCareControls();
      if (t.id === 'anonToggle') {
        if (care.anonymous) care.donorName = 'Anonymous'; else care.donorName = currentPersona().name;
      }
      rerenderCare();
      if (t.id === 'donorName') { const inp = document.querySelector('#donorName'); if (inp) inp.focus(); }
    }
  });

  PF.openCare = openCare;
  PF.openDetail = openDetail;
  PF.showReceipt = showReceipt;
})();
