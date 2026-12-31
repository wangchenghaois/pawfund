/* PawFund core — state, routing, shared UI helpers, illustrations.
 * Everything runs locally in the browser. No network calls. Licence: MIT. */
(function () {
  'use strict';

  const D = window.PawFundData;
  const A = window.PAWFUND_ARTIFACTS;
  const E = window.PawFundEngine.createEngine(A);
  const STORE_KEY = 'pawfund_demo_v3';
  const DAY = 86400000;
  const ROUTES = ['give', 'shelter', 'lab', 'money'];
  const BAND_LABEL = { high: 'High priority', watch: 'Watch', low: 'Steady' };
  const MOMENT_LABEL = { virtual_care: 'Virtual care', quiz: 'Pet quiz', share: 'Shared a story', favorite: 'Favourited', pawpal: 'PawPal renewal' };
  const SEG_LABEL = { new: 'New', casual: 'Casual', pet_parent: 'Pet parent', champion: 'Champion', lapsed: 'Lapsed' };

  // ---------- tiny utilities ----------
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  const esc = (s) => String(s === null || s === undefined ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const fmtNum = (n, digits) => Number(n).toLocaleString('en-MY', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const rm = (n) => 'RM' + fmtNum(round2(Number(n) || 0), 2);
  const rm0 = (n) => {
    const v = round2(Number(n) || 0);
    return 'RM' + v.toLocaleString('en-MY', { minimumFractionDigits: v % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 });
  };
  const pct = (x, d) => (Number(x) * 100).toFixed(d === undefined ? 0 : d) + '%';
  const dateShort = (ts) => new Date(ts).toLocaleDateString('en-MY', { day: 'numeric', month: 'short' });
  const dateLong = (ts) => new Date(ts).toLocaleDateString('en-MY', { day: 'numeric', month: 'short', year: 'numeric' });
  const ageLabel = (months) => {
    const m = Number(months) || 0;
    if (m < 12) return m + ' mo';
    const y = Math.floor(m / 12), r = m % 12;
    return y + ' yr' + (r ? ' ' + r + ' mo' : '');
  };
  const speciesName = (type) => Number(type) === 1 ? 'Dog' : 'Cat';
  const breedName = (id) => (D.breeds.find((b) => b.id === Number(id)) || {}).name || 'Mixed breed';
  const stateName = (id) => (D.states.find((s) => s.id === Number(id)) || {}).name || 'Malaysia';
  const shelterById = (id) => state.shelters.find((s) => s.id === id);
  const petById = (id) => state.pets.find((p) => p.id === id);
  const personaById = (id) => state.supporters.find((s) => s.id === id);
  const currentPersona = () => personaById(state.personaId) || state.supporters[0];

  const IC = {
    paw: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="6.5" cy="9" r="1.7"/><circle cx="10.5" cy="5.5" r="1.7"/><circle cx="15" cy="6" r="1.7"/><circle cx="18.5" cy="10" r="1.7"/><path d="M12 11.5c-3 0-5.5 2.5-5.5 5 0 2 1.6 3.2 3.3 3.2.9 0 1.5-.4 2.2-.4s1.3.4 2.2.4c1.7 0 3.3-1.2 3.3-3.2 0-2.5-2.5-5-5.5-5z"/></svg>',
    heart: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20s-7.5-4.4-7.5-10A4.3 4.3 0 0 1 12 7.2 4.3 4.3 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10z"/></svg>',
    heartFill: '<svg class="icon" viewBox="0 0 24 24" fill="currentColor"><path d="M12 20.4S3.9 15.6 3.9 9.7A4.9 4.9 0 0 1 12 6.4a4.9 4.9 0 0 1 8.1 3.3c0 5.9-8.1 10.7-8.1 10.7z"/></svg>',
    share: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.3 10.8l7.4-4.3M8.3 13.2l7.4 4.3"/></svg>',
    sparkle: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16z"/></svg>',
    shield: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 2.8v5.4c0 4.4-2.9 7.8-7 9.8-4.1-2-7-5.4-7-9.8V5.8L12 3z"/><path d="M8.8 12l2.2 2.2 4.2-4.4"/></svg>',
    check: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.3 4.3L19 7"/></svg>',
    arrow: '<svg class="icon icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    lock: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/><circle cx="12" cy="15.5" r="1.2" fill="currentColor" stroke="none"/></svg>',
    chart: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19h16M6.5 16V9.5M11 16V5.5M15.5 16v-4M20 16V8"/></svg>',
    info: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.6v.2"/></svg>',
    home: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11l8-7 8 7v8a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19v-8z"/><path d="M9.5 20.5V14h5v6.5"/></svg>',
    clock: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7.5V12l3 2"/></svg>',
    refresh: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 0 0-14.6-3.5L4 9M4 5v4h4M4 13a8 8 0 0 0 14.6 3.5L20 15M20 19v-4h-4"/></svg>',
    plus: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    copy: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>'
  };

  // ---------- state ----------
  function calcFee(amount, method) {
    const a = Number(amount) || 0;
    if (method === 'card') return round2(a * D.feeRules.cardRate * (1 + D.feeRules.sst));
    return round2(D.feeRules.fpxFlat * (1 + D.feeRules.sst));
  }
  function calcNet(amount, method, topUp) {
    const fee = calcFee(amount, method);
    return { fee, net: topUp ? round2(amount) : round2(amount - fee), donorPays: topUp ? round2(amount + fee) : round2(amount) };
  }

  function freshState() {
    const now = Date.now();
    const pets = D.pets.map((p) => Object.assign({}, p, {
      adopted: false, isSeed: true, createdAt: now - (Number(p.daysWaiting) || 0) * DAY
    }));
    const shelters = D.shelters.map((s) => Object.assign({}, s));
    const supporters = D.supporters.map((s) => Object.assign({}, s, {
      pawpal: s.pawpal ? Object.assign({}, s.pawpal) : null, favorites: (s.favorites || []).slice()
    }));
    const ledger = D.seedLedger.map((e, i) => {
      const pet = pets.find((p) => p.id === e.petId);
      const m = calcNet(e.amount, e.method, e.topUp);
      return {
        id: 'L' + (i + 1), receipt: e.receipt, donor: e.donor, petId: e.petId,
        shelterId: pet ? pet.shelterId : 'sh1', amount: round2(e.amount), method: e.method,
        topUp: !!e.topUp, fee: m.fee, net: m.net, pawpal: !!e.pawpal, source: 'seed',
        momentType: e.pawpal ? 'pawpal' : 'virtual_care', ts: now - (Number(e.daysAgo) || 0) * DAY
      };
    });
    const payouts = D.shelters.map((s, i) => ({
      id: 'P' + (i + 1), shelterId: s.id, amount: round2(s.seedPayout), ts: now - s.seedPayoutDaysAgo * DAY,
      bank: s.payoutBank, note: 'Seed sandbox payout', source: 'seed'
    }));
    return {
      version: 3, route: 'give', personaId: 'aina', shelterId: 'sh1', quietMode: false,
      pets, shelters, supporters, ledger, payouts, receipts: [], moments: [], nextReceiptNo: 4001,
      filters: { petBand: 'all' }, nudges: { lastDate: null, count: 0 }
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return freshState();
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.version !== 3 || !Array.isArray(parsed.pets) || !Array.isArray(parsed.ledger)) return freshState();
      // make sure all seed pets still exist after a code update
      for (const p of D.pets) if (!parsed.pets.some((x) => x.id === p.id)) parsed.pets.push(Object.assign({}, p, { adopted: false, isSeed: true }));
      parsed.moments = Array.isArray(parsed.moments) ? parsed.moments : [];
      parsed.receipts = Array.isArray(parsed.receipts) ? parsed.receipts : [];
      parsed.filters = parsed.filters || { petBand: 'all' };
      return parsed;
    } catch (err) {
      return freshState();
    }
  }

  let state = loadState();
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (err) { /* private mode / quota — demo still works in memory */ }
  }

  // ---------- domain helpers ----------
  function petRaised(petId) {
    return round2(state.ledger.filter((e) => e.petId === petId).reduce((s, e) => s + e.amount, 0));
  }
  function petNet(petId) {
    return round2(state.ledger.filter((e) => e.petId === petId).reduce((s, e) => s + e.net, 0));
  }
  function petRemaining(pet) { return Math.max(0, round2(pet.goal - petRaised(pet.id))); }
  function petGoalMet(pet) { return petRaised(pet.id) >= pet.goal - 0.004; }
  function petRisk(pet) { return E.scoreRiskPet(pet); }
  function isOpen(pet) { return !!pet && !pet.adopted && !pet.goalMet; }
  function priorityQueue(shelterId) {
    return state.pets
      .filter((p) => !p.adopted && petRemaining(p) > 0.004 && (!shelterId || p.shelterId === shelterId))
      .map((p) => ({ pet: p, risk: petRisk(p) }))
      .sort((a, b) => (b.risk.p - a.risk.p) || ((b.pet.daysWaiting || 0) - (a.pet.daysWaiting || 0)) || a.pet.Name.localeCompare(b.pet.Name))
      .map((x) => x.pet);
  }
  function petCareDays(petId) {
    return round2(petNet(petId) / D.feeRules.dailyCareCost);
  }
  function shelterStats(shelterId) {
    const pets = state.pets.filter((p) => p.shelterId === shelterId);
    const entries = state.ledger.filter((e) => e.shelterId === shelterId);
    const payouts = state.payouts.filter((p) => p.shelterId === shelterId);
    const raised = round2(entries.reduce((s, e) => s + e.amount, 0));
    const net = round2(entries.reduce((s, e) => s + e.net, 0));
    const paid = round2(payouts.reduce((s, p) => s + p.amount, 0));
    return {
      pets: pets.length, active: pets.filter((p) => !p.adopted).length,
      high: pets.filter((p) => !p.adopted && petRisk(p).band === 'high').length,
      adopted: pets.filter((p) => p.adopted).length,
      raised, net, paid, available: round2(net - paid), goal: round2(pets.reduce((s, p) => s + p.goal, 0)),
      entries: entries.length, payouts: payouts.length
    };
  }
  function overallStats() {
    const raised = round2(state.ledger.reduce((s, e) => s + e.amount, 0));
    const net = round2(state.ledger.reduce((s, e) => s + e.net, 0));
    const paid = round2(state.payouts.reduce((s, p) => s + p.amount, 0));
    return {
      raised, net, paid, available: round2(net - paid), gifts: state.ledger.length,
      careDays: round2(net / D.feeRules.dailyCareCost), activePets: state.pets.filter((p) => !p.adopted).length,
      adopted: state.pets.filter((p) => p.adopted).length
    };
  }
  function momentsFor(personaId) {
    return state.moments.filter((m) => m.personaId === personaId);
  }
  function recordMoment(personaId, petId, type) {
    state.moments.push({ id: 'M' + Date.now() + Math.floor(Math.random() * 1000), personaId, petId, type, ts: Date.now() });
    save();
  }
  function donorInput(persona, pet, momentType) {
    const risk = petRisk(pet);
    let match = 0.5;
    if (persona.pet_pref === 'both') match = 1;
    else if ((persona.pet_pref === 'cat' && Number(pet.Type) === 2) || (persona.pet_pref === 'dog' && Number(pet.Type) === 1)) match = 1;
    return {
      prior_gifts: persona.prior_gifts, avg_gift: persona.avg_gift,
      days_since_last_gift: persona.days_since_last_gift, engagement: persona.engagement,
      pet_match: match, risk: risk.p, moment_type: momentType || 'virtual_care'
    };
  }
  function recommendFor(persona, pet, momentType) {
    return E.recommendAsk(donorInput(persona, pet, momentType));
  }
  function whyAskText(persona, pet, ask, rec) {
    const risk = petRisk(pet);
    const care = round2(E.netRevenueForAsk(ask) / D.feeRules.dailyCareCost);
    if (persona.prior_gifts === 0) return 'New supporters usually start small. ' + rm0(ask) + ' is about ' + care.toFixed(1) + ' care days for ' + pet.Name + '.';
    if (persona.id === 'maya') return 'You give monthly and often share. ' + rm0(ask) + ' is about ' + care.toFixed(1) + ' care days for a high-priority pet.';
    if (persona.id === 'lim') return 'It has been a while — a small restart is enough. ' + rm0(ask) + ' is about ' + care.toFixed(1) + ' care days.';
    return 'Based on your giving history and this moment, ' + rm0(ask) + ' is about ' + care.toFixed(1) + ' care days for ' + pet.Name + ' (priority ' + Math.round(risk.p * 100) + '%).';
  }
  function nextAskCopy(persona, pet, momentType) {
    const rec = recommendFor(persona, pet, momentType);
    return { rec, text: whyAskText(persona, pet, rec.best, rec) };
  }

  // Plan how a gift is split across campaigns, without changing state.
  function planAllocation(petId, amount) {
    const amt = round2(amount);
    let target = petById(petId);
    const allocs = [];
    const chosen = new Set();
    const add = (pet, a, reason) => {
      if (a <= 0.004) return;
      const existing = allocs.find((x) => x.petId === pet.id);
      if (existing) { existing.amount = round2(existing.amount + a); if (existing.reason !== reason) existing.mixed = true; }
      else allocs.push({ petId: pet.id, petName: pet.Name, amount: round2(a), reason });
    };
    if (!target) target = priorityQueue()[0] || state.pets[0];
    let remaining = amt;
    if (!target) return { target: null, allocations: [], overflow: 0, fallback: true };
    const primaryRoom = target.adopted ? 0 : Math.max(0, round2(target.goal - petRaised(target.id)));
    const first = Math.min(remaining, primaryRoom);
    if (first > 0.004) { add(target, first, 'primary'); remaining = round2(remaining - first); }
    chosen.add(target.id);
    let guard = 0;
    while (remaining > 0.004 && guard++ < 40) {
      let next = priorityQueue(target.shelterId).find((p) => p.id !== target.id && !chosen.has(p.id));
      if (!next) next = priorityQueue().find((p) => p.id !== target.id && !chosen.has(p.id));
      if (!next) break;
      chosen.add(next.id);
      const room = petRemaining(next);
      const give = Math.min(remaining, room);
      if (give > 0.004) { add(next, give, allocs.length ? 'overflow' : 'primary'); remaining = round2(remaining - give); }
    }
    let fallback = false;
    if (remaining > 0.004) {
      // Every open campaign is funded: park the remainder on the target's shelter care fund.
      add(target, remaining, 'shelter-fund');
      fallback = true; remaining = 0;
    }
    const overflow = round2(allocs.filter((a) => a.reason === 'overflow').reduce((s, a) => s + a.amount, 0));
    return { target, allocations: allocs, overflow, fallback };
  }

  function processDonation(opts) {
    const persona = personaById(opts.personaId) || currentPersona();
    const amount = round2(Number(opts.amount));
    if (!(amount >= 5 && amount <= 500)) throw new Error('Sandbox gifts must be between RM5 and RM500.');
    const method = opts.method === 'card' ? 'card' : 'fpx';
    const topUp = !!opts.topUp;
    const plan = planAllocation(opts.petId, amount);
    if (!plan.target) throw new Error('No open campaign to receive this gift.');
    const now = Date.now();
    const receipt = 'PF-U-' + (state.nextReceiptNo++);
    const fee = calcFee(amount, method);
    const netTotal = topUp ? amount : round2(amount - fee);
    let feeLeft = fee, netLeft = netTotal;
    const allocs = plan.allocations.map((a, i) => {
      const last = i === plan.allocations.length - 1;
      const aFee = last ? round2(feeLeft) : round2(fee * a.amount / amount);
      const aNet = last ? round2(netLeft) : (topUp ? a.amount : round2(a.amount - aFee));
      feeLeft = round2(feeLeft - aFee); netLeft = round2(netLeft - aNet);
      const pet = petById(a.petId);
      return Object.assign({}, a, { shelterId: pet ? pet.shelterId : 'sh1', fee: aFee, net: aNet });
    });
    const donorName = opts.anonymous ? 'Anonymous' : ((opts.donorName || persona.name || 'Supporter').trim() || persona.name);
    const pawpal = !!opts.pawpal;
    const entries = allocs.map((a, i) => ({
      id: 'L' + now + '-' + i, receipt, donor: donorName, anonymous: !!opts.anonymous, personaId: persona.id,
      petId: a.petId, shelterId: a.shelterId, amount: a.amount, method, topUp, fee: a.fee, net: a.net,
      pawpal, source: 'user', momentType: opts.momentType || 'virtual_care', reason: a.reason,
      ts: now, renewal: !!opts.renewal
    }));
    state.ledger.push(...entries);
    // Update the synthetic supporter profile so the next recommendation adapts.
    const oldPrior = Number(persona.prior_gifts) || 0;
    const oldAvg = Number(persona.avg_gift) || 0;
    persona.prior_gifts = oldPrior + 1;
    persona.avg_gift = round2(((oldPrior * oldAvg) + amount) / (oldPrior + 1));
    persona.days_since_last_gift = 0;
    persona.engagement = round2(clamp(persona.engagement + 0.04 + (pawpal ? 0.02 : 0), 0, 1) * 100) / 100;
    if (pawpal) persona.pawpal = { active: true, amount, petId: plan.target.id, nextInDays: 30, startedAt: persona.pawpal && persona.pawpal.active ? persona.pawpal.startedAt : now };
    else if (persona.pawpal && persona.pawpal.active) persona.pawpal = null;
    const requested = petById(opts.petId) || plan.target;
    const receiptObj = {
      receipt, amount, fee, net: netTotal, donorPays: topUp ? round2(amount + fee) : amount, topUp, method,
      donor: donorName, anonymous: !!opts.anonymous, pawpal, pawpalAmount: pawpal ? amount : 0,
      pawpalPetId: pawpal ? plan.target.id : null, allocations: allocs, ts: now,
      requestedPetId: requested ? requested.id : null, requestedPetName: requested ? requested.Name : '',
      careDays: round2(netTotal / D.feeRules.dailyCareCost), personaId: persona.id, renewal: !!opts.renewal
    };
    state.receipts.unshift(receiptObj);
    if (state.receipts.length > 100) state.receipts.length = 100;
    save();
    return receiptObj;
  }

  function runPawPalRenewal(personaId) {
    const persona = personaById(personaId || state.personaId);
    if (!persona || !persona.pawpal || !persona.pawpal.active) return null;
    const pp = persona.pawpal;
    let target = petById(pp.petId);
    if (!isOpen(target)) {
      const sameShelter = target ? priorityQueue(target.shelterId).filter((p) => p.id !== (target && target.id)) : [];
      target = sameShelter[0] || priorityQueue()[0] || target || state.pets[0];
    }
    if (!target) return null;
    return processDonation({
      personaId: persona.id, petId: target.id, amount: pp.amount, method: 'fpx', topUp: false,
      pawpal: true, anonymous: false, donorName: persona.name, momentType: 'pawpal', renewal: true
    });
  }

  function resetDemo() {
    state = freshState();
    save();
    closeModal();
    if (location.hash && location.hash !== '#give') location.hash = '#give'; else render({ scroll: true });
    toast('Demo reset — all shelters, pets, gifts and payouts are back to their starting state.');
  }

  // ---------- pet illustrations (custom inline SVG, no external images) ----------
  let artSeq = 0;
  const ART_PALETTES = {
    mochi: { bg1: '#F3D3C2', bg2: '#FCEDE2', fur: '#F5E9D8', accent: '#D88C64', ear: '#EAB39C', patch: '#D99166', eye: '#4A3428' },
    ciku: { bg1: '#F6E0AC', bg2: '#FFF5DE', fur: '#F1B458', accent: '#D38B2F', ear: '#E9A38A', patch: '#D9953B', eye: '#4D3A1E' },
    mimi: { bg1: '#E3D4EC', bg2: '#F9F1FB', fur: '#F8F3EA', accent: '#C3AED6', ear: '#F0C4C9', patch: '#E6D7C4', eye: '#3E5A63' },
    luna: { bg1: '#D3E0EF', bg2: '#F1F6FB', fur: '#8A94A8', accent: '#5E6A80', ear: '#D9B5BC', patch: '#6F7A90', eye: '#F4C95D' },
    rocky: { bg1: '#D5E5DA', bg2: '#F0F6EE', fur: '#A87B56', accent: '#76563B', ear: '#7E5A40', patch: '#8C6445', eye: '#3B2A1C' },
    biskut: { bg1: '#F2DDC2', bg2: '#FBF1E2', fur: '#D9A05C', accent: '#A66F38', ear: '#B9824C', patch: '#B67B43', eye: '#3F2C1A' },
    kopi: { bg1: '#E1D0BD', bg2: '#F8EEE3', fur: '#8B5E3C', accent: '#5E3D25', ear: '#70492D', patch: '#6F4A30', eye: '#2C1C11' },
    taufu: { bg1: '#F4DFD2', bg2: '#FDF4ED', fur: '#F6F0E8', accent: '#D8C6B5', ear: '#EBC9C1', patch: '#C9B7A6', eye: '#3B2E27' }
  };
  const FALLBACK_PALETTES = [
    { bg1: '#F3D3C2', bg2: '#FCEDE2', fur: '#E9C9A8', accent: '#C98B65', ear: '#E7B3A4', patch: '#D8A27D', eye: '#403026' },
    { bg1: '#D5E5DA', bg2: '#F0F6EE', fur: '#C9A074', accent: '#8D6A4A', ear: '#B58A68', patch: '#A87C57', eye: '#392A1E' },
    { bg1: '#E3D4EC', bg2: '#F9F1FB', fur: '#DDD2C4', accent: '#A18DAF', ear: '#E5BFC6', patch: '#C2B2A2', eye: '#3D3342' }
  ];
  function paletteFor(pet) {
    if (ART_PALETTES[pet.id]) return ART_PALETTES[pet.id];
    const colorMap = { 1: '#6C625C', 2: '#A9794F', 3: '#E2B25C', 4: '#E7C877', 5: '#F0E6D2', 6: '#A6ACB5', 7: '#F5F0E8' };
    const base = FALLBACK_PALETTES[(String(pet.Name || 'x').length + Number(pet.Breed1 || 0)) % FALLBACK_PALETTES.length];
    return Object.assign({}, base, { fur: colorMap[Number(pet.Color1)] || base.fur });
  }
  function petArt(pet, opts) {
    const p = pet || {};
    const pal = paletteFor(p);
    const isCat = Number(p.Type) === 2;
    const uid = 'pa' + (++artSeq);
    const label = (p.Name || 'A rescue pet') + ' — illustrated portrait';
    const bgStyle = (opts && opts.bg) || '';
    const clipId = uid + 'c';
    const patches = {
      mochi: '<path d="M136 118c8-30 34-46 62-38 20 6 22 28 10 44-12 16-40 22-58 16-10-4-16-12-14-22z" fill="' + pal.patch + '" opacity=".9"/><path d="M224 110c16-8 34 0 38 16 4 16-8 28-24 28-10 0-20-8-22-20-2-10 0-18 8-24z" fill="' + pal.patch + '" opacity=".72"/>',
      ciku: '<path d="M170 84c4-14 16-22 28-18 8 4 8 14 2 24-6 10-16 16-24 12-6-4-8-10-6-18z" fill="' + pal.patch + '" opacity=".8"/><path d="M234 96c10-4 22 2 24 12 2 10-8 18-18 16-8-2-14-10-12-18 2-4 2-8 6-10z" fill="' + pal.patch + '" opacity=".65"/>',
      luna: '<path d="M250 74a24 24 0 1 0 18 38 20 20 0 0 1-18-38z" fill="#F6E3A1" opacity=".9"/>',
      taufu: '<path d="M138 122c10-26 32-40 58-36 18 4 24 22 14 38-10 16-34 24-52 18-12-4-22-10-20-20z" fill="' + pal.patch + '" opacity=".85"/>',
      rocky: '<path d="M210 96c18-6 38 4 42 22 4 16-8 30-26 30-14 0-24-10-24-24 0-10 2-22 8-28z" fill="' + pal.patch + '" opacity=".75"/>',
      biskut: '<path d="M150 112c10-20 28-30 48-26 14 4 16 20 8 34-8 14-28 20-42 14-10-4-18-10-14-22z" fill="' + pal.patch + '" opacity=".78"/>',
      kopi: '<path d="M168 88c6-12 18-18 28-14 8 4 8 14 2 22-6 8-16 14-24 10-6-4-8-10-6-18z" fill="' + pal.patch + '" opacity=".8"/>',
      mimi: '<path d="M222 104c12-8 28-2 32 12 4 12-6 24-20 24-10 0-18-8-18-18 0-6 0-14 6-18z" fill="' + pal.patch + '" opacity=".7"/>'
    };
    const patch = patches[p.id] || '<path d="M150 112c10-20 28-30 48-26 14 4 16 20 8 34-8 14-28 20-42 14-10-4-18-10-14-22z" fill="' + pal.patch + '" opacity=".7"/>';
    let ears, muzzle, whiskers, extra = '';
    if (isCat) {
      ears = '<path d="M128 120L138 48c2-8 10-10 16-4l40 36z" fill="' + pal.fur + '"/><path d="M272 120l-10-72c-2-8-10-10-16-4l-40 36z" fill="' + pal.fur + '"/>' +
        '<path d="M144 104l6-38 24 24z" fill="' + pal.ear + '"/><path d="M256 104l-6-38-24 24z" fill="' + pal.ear + '"/>';
      muzzle = '<path d="M186 158c4-6 24-6 28 0 2 4-2 14-14 14s-16-10-14-14z" fill="#FFF7EF" opacity=".85"/><path d="M194 158h12l-6 7z" fill="#D77F72"/><path d="M200 165c0 7-7 11-13 8M200 165c0 7 7 11 13 8" fill="none" stroke="#7B5B4C" stroke-width="2.4" stroke-linecap="round"/>';
      whiskers = '<path d="M166 160l-34-8M166 168l-34 6M234 160l34-8M234 168l34 6" stroke="#FFF9F1" stroke-width="2.2" stroke-linecap="round" opacity=".8"/>';
    } else {
      ears = '<path d="M128 128c-16-6-26-22-22-42 4-18 22-26 36-14 10 8 14 24 16 38z" fill="' + pal.ear + '"/><path d="M272 128c16-6 26-22 22-42-4-18-22-26-36-14-10 8-14 24-16 38z" fill="' + pal.ear + '"/>';
      muzzle = '<ellipse cx="200" cy="164" rx="38" ry="28" fill="#FFF6EC" opacity=".92"/><ellipse cx="200" cy="153" rx="12" ry="9" fill="#4A3328"/><path d="M200 162v6M200 168c-4 7-12 7-16 2M200 168c4 7 12 7 16 2" fill="none" stroke="#6E5040" stroke-width="2.6" stroke-linecap="round"/>';
      whiskers = '';
      if (p.id === 'taufu') extra = '<path d="M268 214c18 2 32 12 38 26" stroke="' + pal.accent + '" stroke-width="16" stroke-linecap="round" fill="none" opacity=".35"/>';
    }
    const collar = '<path d="M150 196c30 18 70 18 100 0" fill="none" stroke="' + (p.id === 'luna' ? '#E8AA3A' : '#1F6F5C') + '" stroke-width="11" stroke-linecap="round"/><circle cx="200" cy="214" r="9" fill="#F3C05B"/><circle cx="197" cy="211" r="2.5" fill="#FFF4D2"/>';
    const eyeL = p.id === 'rocky' || p.id === 'luna' ? 6 : 7;
    const eyes = '<ellipse cx="168" cy="132" rx="' + eyeL + '" ry="' + (eyeL + 2) + '" fill="' + pal.eye + '"/><ellipse cx="232" cy="132" rx="' + eyeL + '" ry="' + (eyeL + 2) + '" fill="' + pal.eye + '"/>' +
      '<circle cx="170" cy="128" r="2.6" fill="#fff"/><circle cx="234" cy="128" r="2.6" fill="#fff"/><circle cx="165" cy="137" r="1.3" fill="#fff" opacity=".7"/><circle cx="229" cy="137" r="1.3" fill="#fff" opacity=".7"/>';
    const brows = '<path d="M156 116c7-5 16-5 23-2M221 114c7-3 16-3 23 2" fill="none" stroke="' + pal.accent + '" stroke-width="3" stroke-linecap="round" opacity=".55"/>';
    return '<div class="pet-art-svg" style="' + bgStyle + '">' +
      '<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" role="img" aria-label="' + esc(label) + '">' +
      '<defs><linearGradient id="' + uid + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + pal.bg1 + '"/><stop offset="1" stop-color="' + pal.bg2 + '"/></linearGradient>' +
      '<clipPath id="' + clipId + '"><rect width="400" height="300"/></clipPath></defs>' +
      '<g clip-path="url(#' + clipId + ')">' +
      '<rect width="400" height="300" fill="url(#' + uid + ')"/>' +
      '<circle cx="332" cy="54" r="62" fill="' + pal.accent + '" opacity=".18"/>' +
      '<circle cx="66" cy="58" r="26" fill="#fff" opacity=".28"/>' +
      '<circle cx="92" cy="46" r="10" fill="#fff" opacity=".24"/>' +
      '<path d="M0 250c52-34 96-42 144-22 46 18 82 10 126-12 48-24 92-20 130 4v80H0z" fill="' + pal.accent + '" opacity=".2"/>' +
      '<path d="M0 274c60-22 116-24 172-6 58 18 122 16 228-14v46H0z" fill="#FFFDF8" opacity=".35"/>' +
      '<g opacity=".8"><path d="M42 232c2-26 10-42 24-58M42 232c-2-18-8-30-18-42M42 232c8-12 18-20 30-24" fill="none" stroke="#4F8A76" stroke-width="5" stroke-linecap="round"/><circle cx="66" cy="172" r="7" fill="#6DA48E"/><circle cx="24" cy="190" r="6" fill="#6DA48E"/><circle cx="72" cy="208" r="5" fill="#6DA48E"/></g>' +
      '<g opacity=".75"><path d="M360 238c-2-22-8-36-20-50M360 238c2-16 8-26 16-36M360 238c-8-10-16-16-26-20" fill="none" stroke="#4F8A76" stroke-width="4.5" stroke-linecap="round"/><circle cx="340" cy="186" r="6" fill="#6DA48E"/><circle cx="378" cy="200" r="5" fill="#6DA48E"/></g>' +
      // body
      '<ellipse cx="200" cy="276" rx="104" ry="78" fill="' + pal.fur + '"/>' +
      '<ellipse cx="200" cy="286" rx="62" ry="50" fill="#FFF8EF" opacity=".55"/>' +
      // ears behind head
      ears +
      // head
      '<ellipse cx="200" cy="134" rx="84" ry="76" fill="' + pal.fur + '"/>' +
      patch + brows + eyes + muzzle + whiskers +
      // little front paws
      '<ellipse cx="154" cy="274" rx="28" ry="20" fill="' + pal.fur + '"/><ellipse cx="246" cy="274" rx="28" ry="20" fill="' + pal.fur + '"/>' +
      '<path d="M146 276v8M156 276v9M166 276v8M238 276v8M248 276v9M258 276v8" stroke="' + pal.accent + '" stroke-width="2.6" stroke-linecap="round" opacity=".45"/>' +
      collar + extra +
      '<g fill="' + pal.accent + '" opacity=".55"><path d="M64 116l3.5 8 8 3.5-8 3.5-3.5 8-3.5-8-8-3.5 8-3.5z"/><path d="M328 150l2.6 6 6 2.6-6 2.6-2.6 6-2.6-6-6-2.6 6-2.6z"/></g>' +
      '</g></svg></div>';
  }

  // ---------- modal, toast ----------
  let modalLastFocus = null;
  function openModal(html, opts) {
    const root = document.getElementById('modalRoot');
    modalLastFocus = document.activeElement;
    root.innerHTML = '<div class="modal-overlay" data-overlay="1"><div class="modal' + (opts && opts.wide ? ' modal-wide' : '') + '" role="dialog" aria-modal="true" aria-label="' + esc((opts && opts.label) || 'Dialog') + '">' +
      '<button class="modal-close" type="button" data-close-modal="1" aria-label="Close dialog">×</button>' + html + '</div></div>';
    document.body.style.overflow = 'hidden';
    const closeBtn = $('.modal-close', root);
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }
  function setModal(html, opts) {
    const root = document.getElementById('modalRoot');
    const modal = $('.modal', root);
    if (!modal) { openModal(html, opts); return; }
    modal.className = 'modal' + (opts && opts.wide ? ' modal-wide' : '');
    modal.innerHTML = '<button class="modal-close" type="button" data-close-modal="1" aria-label="Close dialog">×</button>' + html;
    const body = $('.modal', root);
    if (body) body.scrollTop = 0;
  }
  function closeModal() {
    const root = document.getElementById('modalRoot');
    if (!root || !root.innerHTML) return;
    root.innerHTML = '';
    document.body.style.overflow = '';
    if (modalLastFocus && modalLastFocus.focus) modalLastFocus.focus({ preventScroll: true });
  }
  let toastTimer = null;
  function toast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3600);
  }
  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; }
    } catch (err) { /* fall through to legacy path */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.left = '-9999px';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy'); document.body.removeChild(ta); return ok;
    } catch (err) { return false; }
  }

  // ---------- routing / rendering ----------
  const views = {};
  function routeFromHash() {
    const h = (location.hash || '').replace(/^#/, '').split('?')[0];
    return ROUTES.indexOf(h) !== -1 ? h : 'give';
  }
  function syncNav() {
    $$('.main-nav a').forEach((a) => {
      const on = a.getAttribute('data-nav') === state.route;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }
  let lastRenderedRoute = null;
  function render(opts) {
    state.route = routeFromHash();
    const view = views[state.route] || views.give;
    const main = document.getElementById('app');
    if (!main) return;
    main.innerHTML = view.render();
    syncNav();
    if (view.afterRender) view.afterRender();
    if (opts && opts.scroll && lastRenderedRoute !== state.route) window.scrollTo({ top: 0, behavior: 'auto' });
    if (opts && opts.scroll && lastRenderedRoute === null) window.scrollTo(0, 0);
    lastRenderedRoute = state.route;
  }
  function go(route) {
    const r = ROUTES.indexOf(route) !== -1 ? route : 'give';
    if (routeFromHash() === r) { state.route = r; render(); window.scrollTo({ top: 0, behavior: 'auto' }); }
    else location.hash = '#' + r;
  }
  function rerender() { render(); }

  // expose
  window.PawFund = {
    D, A, E, IC, state: () => state, save, render, rerender, go, views, petArt, paletteFor,
    $, $$, clamp, round2, esc, fmtNum, rm, rm0, pct, dateShort, dateLong, ageLabel, speciesName, breedName, stateName,
    shelterById, petById, personaById, currentPersona, calcFee, calcNet, petRaised, petNet, petRemaining, petGoalMet,
    petRisk, isOpen, priorityQueue, petCareDays, shelterStats, overallStats, momentsFor, recordMoment, donorInput,
    recommendFor, nextAskCopy, whyAskText, planAllocation, processDonation, runPawPalRenewal, resetDemo,
    openModal, setModal, closeModal, toast, copyText, syncNav,
    BAND_LABEL, MOMENT_LABEL, SEG_LABEL, DAY, STORE_KEY, freshState
  };

  // global modal close handling
  document.addEventListener('click', (e) => {
    const t = e.target;
    if (t && t.closest && t.closest('[data-close-modal]')) { closeModal(); return; }
    if (t && t.matches && t.matches('.modal-overlay')) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.getElementById('modalRoot').innerHTML) closeModal();
  });
  window.addEventListener('hashchange', () => {
    state.route = routeFromHash();
    save();
    render({ scroll: true });
  });
  window.addEventListener('DOMContentLoaded', () => {
    state.route = routeFromHash();
    render({ scroll: true });
  });
})();
