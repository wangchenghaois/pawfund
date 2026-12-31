/* PawFund inference engine — pure JavaScript, zero dependencies, runs in the browser or Node.
 * Mirrors the Python feature engineering in notebook/pawfund.ipynb.
 * Licence: MIT. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();
  } else {
    root.PawFundEngine = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const RISK_KEYWORDS = [
    'urgent', 'rescue', 'vaccin', 'steril', 'neuter', 'health', 'medical', 'treatment',
    'injur', 'special', 'shy', 'playful', 'friendly', 'loving', 'adopt', 'forever',
    'home', 'food', 'fund', 'donat', 'sick', 'skin', 'flu', 'feline', 'parvo', 'distemper'
  ];

  const CAT_LABELS = {
    Type: 'Species', Breed1: 'Primary breed', Breed2: 'Second breed', Gender: 'Gender',
    Color1: 'Primary colour', Color2: 'Second colour', Color3: 'Third colour',
    MaturitySize: 'Size', FurLength: 'Fur length', Vaccinated: 'Vaccinated',
    Dewormed: 'Dewormed', Sterilized: 'Sterilised', Health: 'Health', State: 'State'
  };

  const NUM_LABELS = {
    Age: 'Age (months)', age_log: 'Age (log)', has_name: 'Has a name', name_len: 'Name length',
    is_baby: 'Baby under 3 months', is_young: 'Young, 3–12 months', is_senior: 'Senior, 7+ years',
    mixed: 'Mixed breed', n_colors: 'Number of colours', Fee: 'Adoption fee (RM)', fee_log: 'Fee (log)',
    free: 'Free adoption', PhotoAmt: 'Number of photos', photo_log: 'Photos (log)', no_photo: 'No photo',
    VideoAmt: 'Number of videos', has_video: 'Has video', Quantity: 'Pets in profile',
    status_known: 'Any health status known', all_known: 'Vaccinated, dewormed & sterilised',
    special_need: 'Special health need', desc_len: 'Description length', desc_log: 'Description length (log)',
    desc_words: 'Description words', desc_excl: 'Exclamation marks', desc_q: 'Question marks',
    desc_digits: 'Digits in description', desc_upper: 'Uppercase ratio'
  };

  const DONOR_LABELS = {
    log_ask: 'Ask amount (log)', log_ask_sq: 'Ask amount (log²)', prior_log: 'Giving history',
    avg_log: 'Average past gift', is_new: 'First-time supporter', days_lapsed: 'Recency',
    engagement: 'Engagement', pet_match: 'Pet matches preference', risk: 'Pet needs attention',
    ask_x_avg: 'Ask × average gift', ask_x_prior: 'Ask × giving history', ask_x_new: 'Ask × first-time',
    ask_x_days: 'Ask × recency', ask_x_eng: 'Ask × engagement'
  };

  function num(v, fallback) {
    if (v === null || v === undefined || v === '') return fallback === undefined ? 0 : fallback;
    const n = Number(v);
    return Number.isFinite(n) ? n : (fallback === undefined ? 0 : fallback);
  }

  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

  function sigmoid(z) {
    if (z >= 0) { const e = Math.exp(-z); return 1 / (1 + e); }
    const e = Math.exp(z); return e / (1 + e);
  }

  function canonCat(v) {
    if (v === null || v === undefined || v === '') return '';
    if (typeof v === 'number') {
      return Number.isInteger(v) ? String(v) : String(v);
    }
    const s = String(v).trim();
    const n = Number(s);
    if (s !== '' && Number.isFinite(n) && Number.isInteger(n)) return String(n);
    return s;
  }

  function roundHalfEven(x) {
    const f = Math.floor(x);
    const diff = x - f;
    if (diff > 0.5) return f + 1;
    if (diff < 0.5) return f;
    return f % 2 === 0 ? f : f + 1;
  }

  function codePointLength(s) { return Array.from(s).length; }

  function asText(v) {
    if (v === null || v === undefined) return '';
    return String(v);
  }

  // ---------- Shared preprocessing (mirrors Python build_pet_features) ----------
  function petRawFeatures(input) {
    const src = input || {};
    const numCols = ['Age', 'Breed1', 'Breed2', 'Gender', 'Color1', 'Color2', 'Color3',
      'MaturitySize', 'FurLength', 'Vaccinated', 'Dewormed', 'Sterilized', 'Health', 'Quantity',
      'Fee', 'State', 'VideoAmt', 'PhotoAmt'];
    const n = {};
    for (const c of numCols) n[c] = num(src[c], 0);
    let name = asText(src.Name).split('No Name Yet').join('');
    const desc = asText(src.Description);
    const f = {};
    for (const c of numCols) f[c] = n[c];
    f.has_name = name.length > 0 ? 1 : 0;
    f.name_len = clamp(codePointLength(name), 0, 30);
    f.age_log = Math.log1p(n.Age);
    f.is_baby = n.Age < 3 ? 1 : 0;
    f.is_young = (n.Age >= 3 && n.Age <= 12) ? 1 : 0;
    f.is_senior = n.Age > 84 ? 1 : 0;
    f.mixed = n.Breed2 > 0 ? 1 : 0;
    f.n_colors = (n.Color1 > 0 ? 1 : 0) + (n.Color2 > 0 ? 1 : 0) + (n.Color3 > 0 ? 1 : 0);
    f.free = n.Fee === 0 ? 1 : 0;
    f.fee_log = Math.log1p(n.Fee);
    f.photo_log = Math.log1p(n.PhotoAmt);
    f.no_photo = n.PhotoAmt === 0 ? 1 : 0;
    f.has_video = n.VideoAmt > 0 ? 1 : 0;
    f.status_known = (n.Vaccinated === 1 || n.Dewormed === 1 || n.Sterilized === 1) ? 1 : 0;
    f.all_known = (n.Vaccinated === 1 && n.Dewormed === 1 && n.Sterilized === 1) ? 1 : 0;
    f.special_need = n.Health > 1 ? 1 : 0;
    f.desc_len = codePointLength(desc);
    const words = desc.trim() === '' ? [] : desc.trim().split(/\s+/);
    f.desc_words = words.length;
    f.desc_log = Math.log1p(f.desc_words);
    f.desc_excl = clamp((desc.match(/!/g) || []).length, 0, 10);
    f.desc_q = clamp((desc.match(/\?/g) || []).length, 0, 10);
    f.desc_digits = clamp((desc.match(/\d/g) || []).length, 0, 20);
    const cps = Array.from(desc);
    let upper = 0;
    for (const ch of cps) { if (/\p{Lu}/u.test(ch)) upper += 1; }
    f.desc_upper = upper / Math.max(cps.length, 1);
    const low = desc.toLowerCase();
    for (const kw of RISK_KEYWORDS) {
      f['kw_' + kw] = low.indexOf(kw) !== -1 ? 1 : 0;
    }
    return { numeric: f, cat: { Name: name, Description: desc, src: src } };
  }

  // ---------- TF-IDF (mirrors sklearn TfidfVectorizer defaults) ----------
  function makeTextModel(textArtifact) {
    const terms = textArtifact.terms;
    const idf = textArtifact.idf;
    const coef = textArtifact.coef;
    const stop = new Set(textArtifact.stopwords || []);
    const index = Object.create(null);
    for (let i = 0; i < terms.length; i++) index[terms[i]] = i;

    function tokens(text) {
      const low = asText(text).toLowerCase();
      const raw = low.match(/[\p{L}\p{N}_]+/gu) || [];
      const out = [];
      for (const tok of raw) {
        if (codePointLength(tok) >= 2 && !stop.has(tok)) out.push(tok);
      }
      return out;
    }

    function vectorize(text) {
      const toks = tokens(text);
      const counts = new Map();
      const add = (t) => { const i = index[t]; if (i !== undefined) counts.set(i, (counts.get(i) || 0) + 1); };
      for (let i = 0; i < toks.length; i++) {
        add(toks[i]);
        if (i + 1 < toks.length) add(toks[i] + ' ' + toks[i + 1]);
      }
      if (!counts.size) return { entries: [], sparse: new Map(), norm: 0 };
      const entries = [];
      let sq = 0;
      for (const [i, c] of counts) {
        const w = (1 + Math.log(c)) * idf[i];
        entries.push([i, w]);
        sq += w * w;
      }
      const norm = Math.sqrt(sq);
      const sparse = new Map();
      for (const [i, w] of entries) sparse.set(i, w / norm);
      return { entries, sparse, norm };
    }

    function dot(text) {
      const v = vectorize(text);
      let s = 0;
      const contribs = [];
      for (const [i, w] of v.sparse) {
        const c = w * coef[i];
        s += c;
        if (Math.abs(c) > 1e-9) contribs.push({ term: terms[i], contrib: c });
      }
      contribs.sort((a, b) => Math.abs(b.contrib) - Math.abs(a.contrib));
      return { dot: s, contribs };
    }

    return { tokens, vectorize, dot, index, size: terms.length };
  }

  function createEngine(artifacts) {
    if (!artifacts) throw new Error('PawFund artefacts are required');
    const risk = artifacts.risk;
    const donor = artifacts.donor;
    const textModel = makeTextModel(risk.text);
    const riskNumByName = Object.create(null);
    for (const item of risk.numeric) riskNumByName[item.name] = item;
    const riskCatByName = Object.create(null);
    for (const block of risk.categorical) riskCatByName[block.name] = block.coef;
    const donorNumByName = Object.create(null);
    for (const item of donor.numeric) donorNumByName[item.name] = item;
    const donorCat = donor.categorical;

    function scoreRiskPet(input, opts) {
      const raw = petRawFeatures(input);
      let logit = risk.intercept;
      const contributions = [];
      for (const item of risk.numeric) {
        const x = num(raw.numeric[item.name], 0);
        const c = ((x - item.mean) / item.scale) * item.coef;
        logit += c;
        contributions.push({ kind: 'numeric', key: item.name, label: NUM_LABELS[item.name] || (item.name.indexOf('kw_') === 0 ? 'Mentions “' + item.name.slice(3) + '”' : item.name), contrib: c, value: x });
      }
      for (const block of risk.categorical) {
        const key = canonCat(input ? input[block.name] : undefined);
        const c = block.coef[key];
        if (c !== undefined) {
          logit += c;
          contributions.push({ kind: 'categorical', key: block.name, label: CAT_LABELS[block.name] || block.name, value: key, contrib: c });
        }
      }
      const text = textModel.dot(raw.cat.Description);
      logit += text.dot;
      for (const t of text.contribs.slice(0, 12)) {
        contributions.push({ kind: 'text', key: t.term, label: '“' + t.term + '” in description', value: t.term, contrib: t.contrib });
      }
      const p = sigmoid(logit);
      const thresholds = risk.thresholds;
      const band = p >= thresholds.high ? 'high' : (p >= thresholds.watch ? 'watch' : 'low');
      const sorted = contributions.slice().sort((a, b) => Math.abs(b.contrib) - Math.abs(a.contrib));
      if (opts && opts.full) return { p, band, logit, contributions: sorted, raw };
      return { p, band, logit, contributions: sorted };
    }

    // ---------- Donor next-ask policy (mirrors Python donor_features) ----------
    function donorFeatureVector(input, ask) {
      const src = input || {};
      const a = clamp(Number.isFinite(Number(ask)) && ask !== null && ask !== '' ? Number(ask) : 10, 1, 500);
      const prior = clamp(num(src.prior_gifts, 0), 0, 100);
      let avg = clamp(num(src.avg_gift, 0), 0, 1000);
      const days = clamp(num(src.days_since_last_gift, 365), 0, 365) / 365;
      const eng = clamp(num(src.engagement, 0.4), 0, 1);
      const match = clamp(num(src.pet_match, 0), 0, 1);
      const risk = clamp(num(src.risk, 0.3), 0, 1);
      const isNew = prior === 0 ? 1 : 0;
      if (isNew) avg = 0;
      const logAsk = Math.log(a / 10);
      const lp = Math.log1p(prior);
      const la = Math.log1p(avg);
      const f = {
        log_ask: logAsk, log_ask_sq: logAsk * logAsk, prior_log: lp, avg_log: la,
        is_new: isNew, days_lapsed: days, engagement: eng, pet_match: match, risk: risk,
        ask_x_avg: logAsk * la, ask_x_prior: logAsk * lp, ask_x_new: logAsk * isNew,
        ask_x_days: logAsk * days, ask_x_eng: logAsk * (eng - 0.5)
      };
      return {
        numeric: f,
        cat: {
          moment_type: src.moment_type === undefined || src.moment_type === null || src.moment_type === '' ? 'virtual_care' : String(src.moment_type),
          ask_cat: String(roundHalfEven(a))
        }
      };
    }

    function scoreDonor(input, ask) {
      const raww = donorFeatureVector(input, ask);
      let logit = donor.intercept;
      const contributions = [];
      for (const item of donor.numeric) {
        const x = raww.numeric[item.name];
        const c = ((x - item.mean) / item.scale) * item.coef;
        logit += c;
        contributions.push({ kind: 'numeric', key: item.name, label: DONOR_LABELS[item.name] || item.name, contrib: c });
      }
      for (const name of Object.keys(donorCat)) {
        const block = donorCat[name];
        const k = raww.cat[name];
        if (block && Object.prototype.hasOwnProperty.call(block, k)) {
          const c = block[k];
          logit += c;
          contributions.push({ kind: 'categorical', key: name, label: name === 'moment_type' ? 'Moment type' : 'Ask amount', value: k, contrib: c });
        }
      }
      return { p: sigmoid(logit), logit, contributions: contributions.sort((a, b) => Math.abs(b.contrib) - Math.abs(a.contrib)) };
    }

    function netRevenueForAsk(ask) {
      const fee = donor.fee.fpx_share * donor.fee.fpx_fee + donor.fee.card_share * donor.fee.card_rate * ask;
      return ask - fee;
    }

    function recommendAsk(input) {
      const arms = donor.arms.slice().sort((a, b) => a - b);
      const rows = arms.map((arm) => {
        const r = scoreDonor(input, arm);
        const net = netRevenueForAsk(arm);
        return { arm, p: r.p, net, ev: r.p * net };
      });
      let best = rows[0];
      for (const row of rows) if (row.ev > best.ev) best = row;
      return { best: best.arm, bestRow: best, arms: rows, oracleArm: best.arm };
    }

    function topContributions(contribs, n) {
      return contribs.slice(0, n || 5).map((c) => ({
        label: c.label, kind: c.kind, value: c.value,
        contrib: Math.round(c.contrib * 1000) / 1000
      }));
    }

    return {
      artifacts, risk, donor,
      scoreRiskPet, scoreDonor, recommendAsk, netRevenueForAsk,
      topContributions, textModel,
      canonCat, sigmoid, roundHalfEven,
      exports: { petRawFeatures, makeTextModel, donorFeatureVector, tokens: textModel.tokens, vectorize: textModel.vectorize }
    };
  }

  return {
    createEngine, RISK_KEYWORDS, CAT_LABELS, NUM_LABELS, DONOR_LABELS,
    canonCat, sigmoid, roundHalfEven, petRawFeatures
  };
});
