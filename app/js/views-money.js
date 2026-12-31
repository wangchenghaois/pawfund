/* PawFund — transparency, money flow, unit economics, pilot plan, guardrails and FAQ. */
(function () {
  'use strict';
  const PF = window.PawFund;
  const { A, IC, state, esc, rm, rm0, pct, overallStats } = PF;

  function flowHtml() {
    const feeFpx = rm(1.25 * 1.08), feeCard = '1.944%';
    return '<section class="section"><div class="section-head"><div><span class="kicker">Follow the ringgit</span><h2>Who pays, and how the money reaches the pets.</h2><p>A gift never passes through PawFund’s pocket. It goes from the supporter, through a licensed payment rail, to a verified shelter or rescuer account — with a receipt at every step.</p></div></div>' +
      '<div class="panel">' +
        '<div class="flow">' +
          '<div class="flow-node"><div class="fn-tag">Step 1 · Supporter</div><h3>You give RM20.</h3><p>Choose FPX or card in the sandbox checkout. Optionally add the processing fee so the shelter gets the full gift, and optionally turn it into a monthly PawPal.</p><ul class="fn-list"><li><span>Gift options</span><strong>RM5 · 10 · 20 · 50</strong></li><li><span>Fee top-up</span><strong>Opt-in, unticked by default for new givers</strong></li><li><span>Recurring</span><strong>PawPal, optional &amp; cancellable</strong></li></ul></div>' +
          '<div class="flow-arrow" aria-hidden="true">→</div>' +
          '<div class="flow-node"><div class="fn-tag">Step 2 · Payment rail</div><h3>Processing fee, no platform cut.</h3><p>A licensed payment service provider would process FPX or card payments. The fee is either deducted from the gift or covered by the supporter’s optional top-up. PawFund keeps <strong>RM0.00</strong> of every gift.</p><ul class="fn-list"><li><span>FPX (80% of demo mix)</span><strong>' + feeFpx + ' flat</strong></li><li><span>Card (20% of demo mix)</span><strong>' + feeCard + '</strong></li><li><span>PawFund platform fee</span><strong>RM0.00</strong></li></ul></div>' +
          '<div class="flow-arrow" aria-hidden="true">→</div>' +
          '<div class="flow-node"><div class="fn-tag">Step 3 · Verified shelter</div><h3>The shelter receives the net.</h3><p>The ledger credits the pet’s campaign, the shelter withdraws to its verified bank account, and the receipt shows the split. If a campaign is full, overflow goes to the next overlooked pet.</p><ul class="fn-list"><li><span>RM20 FPX, no top-up</span><strong>RM18.65 net = 3.7 care days</strong></li><li><span>RM20 FPX, fee covered</span><strong>RM20.00 net = 4.0 care days</strong></li><li><span>Care-day unit</span><strong>RM5 per day</strong></li></ul></div>' +
        '</div>' +
        '<div class="subflows">' +
          '<div class="subflow"><div class="sf-label">Who pays for PawFund itself?</div><strong>Not the gifts.</strong><p>Hosting and audit are covered by a CSR / foundation sponsor and, after the pilot, by an optional shelter Pro tool (RM39/month, free in the pilot). We do not sell donor data, run ads on pet pages, or take a percentage of care gifts. During the pilot the founder absorbs the ~RM25/month hosting cost.</p></div>' +
          '<div class="subflow"><div class="sf-label">How PetFinder.my fits</div><strong>Distribution &amp; trust partner.</strong><p>PetFinder.my already connects rescuers, shelters and adopters. PawFund is a complementary giving layer: it does not scrape or query live PetFinder.my data. With permission, listings and a “Care Moment” button can be surfaced to PetFinder.my’s audience, and verified rescuers can onboard through an agreed referral flow. PetFinder.my can also receive a named CSR sponsor for the programme.</p></div>' +
          '<div class="subflow"><div class="sf-label">How verification works</div><strong>Shelter or rescuer → verified account.</strong><p>Each shelter or rescuer submits registration details (e.g. SSM or NGO registration where applicable), a contactable office bearer, and a bank account in the organisation’s name. PetFinder.my-verified rescuers are fast-tracked. Production payouts go only to that verified account on a published schedule; the ledger reconciles every payout to receipts.</p></div>' +
        '</div>' +
        '<div class="two-col mt-16" style="margin-top:16px">' +
          '<div class="callout"><strong>What is simulated in this prototype:</strong> the checkout, receipts, ledger and payouts are sandbox simulations stored only in this browser. No PSP, bank or e-wallet is contacted, and no card or bank credentials are collected. PawPal renewals are simulated on demand.</div>' +
          '<div class="callout warn"><strong>What goes live in a pilot:</strong> a licensed Malaysian PSP (FPX + card) with verified sub-merchant or dedicated accounts, signed webhooks writing to an append-only ledger, scheduled bank payouts, PSP-tokenised recurring gifts, and independent reconciliation before any public fundraising.</div>' +
        '</div>' +
      '</div>' +
    '</section>';
  }

  function economicsHtml() {
    const meta = A.meta || {};
    const scenarios = meta.scenarios || [];
    const scale = meta.scale || [];
    const base = scenarios.find((s) => /^Base/.test(s.Scenario)) || scenarios[1] || scenarios[0] || {};
    const cons = scenarios.find((s) => /Conservative/.test(s.Scenario)) || scenarios[0] || {};
    const up = scenarios.find((s) => /Upside/.test(s.Scenario)) || scenarios[2] || {};
    const host = meta.hosting_rm_per_month || 25.2;
    const scRows = scenarios.map((s) => '<tr class="' + (/^Base/.test(s.Scenario) ? 'highlight-row' : '') + '"><td><strong>' + esc(s.Scenario) + '</strong></td><td class="num mono">' + rm(s['Net raised / month']) + '</td><td class="num mono">' + rm(s['Hosting + inference / month']) + '</td><td class="num mono">' + pct(s['Infra as % of funds'], 2) + '</td><td class="num mono">' + Number(s['Funds raised per RM1 infra']).toFixed(2) + '×</td><td class="num mono">' + rm(s['Fixed-RM10 policy, same moments']) + '</td><td class="num mono">' + (s['Policy lift (RM / month)'] > 0 ? '+' : '') + rm(s['Policy lift (RM / month)']) + '</td></tr>').join('');
    const scaleRows = scale.map((s) => '<tr class="' + (String(s['Monthly active users']) === '1,000' ? 'highlight-row' : '') + '"><td><strong>' + esc(s['Monthly active users']) + ' MAU</strong></td><td class="num mono">' + rm(s['Hosting + inference / month (RM)']) + '</td><td class="num mono">' + rm(s['Cost per 1,000 MAU (RM)']) + '</td><td class="num mono">' + rm(s['Conservative funds / month (RM)']) + '</td><td class="num mono">' + (Number(s['Conservative funds / month (RM)']) / Number(s['Hosting + inference / month (RM)'])).toFixed(1) + '×</td></tr>').join('');
    return '<section class="section"><div class="section-head"><div><span class="kicker">Unit economics</span><h2>RM25.20 a month to run 1,000 active users.</h2><p>Because the app is static and both models run on the supporter’s device, marginal inference cost is zero. The only recurring cost is hosting the files, plus a small allocation for domain, functions and monitoring. Here is that cost next to the funds each 1,000 monthly active users (MAU) can raise.</p></div></div>' +
      '<div class="metric-grid" style="grid-template-columns:repeat(5,minmax(0,1fr))">' +
        '<div class="metric-card accent"><div class="m-label">Cost per 1,000 MAU</div><div class="m-value">' + rm(host) + '<span style="font-size:13px;font-family:var(--font-ui);font-weight:600;color:#BFD4CC"> /mo</span></div><div class="m-sub">hosting + inference · $6/mo @ RM4.20/USD</div></div>' +
        '<div class="metric-card"><div class="m-label">Base funds / 1,000 MAU</div><div class="m-value">' + rm0(base['Net raised / month'] || 1506.19) + '</div><div class="m-sub">net raised per month · ' + esc(base.Scenario || '') + '</div></div>' +
        '<div class="metric-card"><div class="m-label">Infra as % of funds</div><div class="m-value">' + pct(base['Infra as % of funds'] || 0.0167, 2) + '</div><div class="m-sub">' + pct(cons['Infra as % of funds'] || 0.1255, 1) + ' in conservative case</div></div>' +
        '<div class="metric-card"><div class="m-label">Funds per RM1 infra</div><div class="m-value">' + Number(base['Funds raised per RM1 infra'] || 59.77).toFixed(1) + '×</div><div class="m-sub">' + Number(cons['Funds raised per RM1 infra'] || 7.97).toFixed(1) + '× even in conservative case</div></div>' +
        '<div class="metric-card"><div class="m-label">Marginal inference cost</div><div class="m-value">RM0</div><div class="m-sub">risk + ask models run in the browser; no GPU/API call</div></div>' +
      '</div>' +
      '<div class="panel"><div class="panel-head"><div><span class="kicker no-line">Per 1,000 monthly active users</span><h2 style="font-family:var(--font-display);font-size:27px;margin-top:3px">Costs vs funds raised, three scenarios.</h2><p>Net raised = gifts after payment fees, before any optional top-ups. “Policy lift” is the extra net raised versus a fixed-RM10 ask on the same care moments.</p></div></div>' +
        '<div class="table-wrap"><table><thead><tr><th>Scenario</th><th class="num">Net raised / month</th><th class="num">Hosting + inference</th><th class="num">Infra % of funds</th><th class="num">Funds per RM1 infra</th><th class="num">Fixed-RM10 policy</th><th class="num">Policy lift</th></tr></thead><tbody>' + scRows + '</tbody></table></div>' +
        '<div class="callout mt-16" style="font-size:13px"><strong>How to read this:</strong> the Conservative row assumes only 20% of MAU complete one care moment a month and gives at the low end; it still raises <strong>' + rm(cons['Net raised / month'] || 200.82) + '</strong> a month against <strong>' + rm(host) + '</strong> of hosting — about <strong>' + Number(cons['Funds raised per RM1 infra'] || 7.97).toFixed(1) + '×</strong> the infrastructure cost. The Base and Upside rows use the synthetic donor simulator (1.5 and 2.5 moments per MAU per month) and are scenarios to test in the pilot, not forecasts.</div>' +
        '<p class="fine mt-12">Assumptions: cloud storage/CDN + domain + a small serverless allowance totals US$6/month; USD/MYR 4.20. Payment processing fees are paid from each gift or by the donor’s optional top-up and are not a PawFund operating cost. Pro tool revenue and sponsorship are excluded from funds raised, so the ratio is conservative. At 1,000 MAU, even 100% of the conservative scenario’s funds is 8× hosting.</p>' +
      '</div>' +
      '<div class="panel mt-20"><div class="panel-head"><div><span class="kicker no-line">Scaling</span><h2 style="font-family:var(--font-display);font-size:27px;margin-top:3px">Costs grow far more slowly than users.</h2><p>Hosting scales in steps, not linearly: static assets sit behind a CDN and inference stays on the user’s device. The figures below are planning assumptions for a static deployment with modest serverless use.</p></div></div>' +
        '<div class="table-wrap"><table><thead><tr><th>Monthly active users</th><th class="num">Hosting + inference / month</th><th class="num">Cost per 1,000 MAU</th><th class="num">Conservative funds / month</th><th class="num">Funds / infra cost</th></tr></thead><tbody>' + scaleRows + '</tbody></table></div>' +
        '<p class="fine mt-12">Scale assumptions: at 10,000 MAU, US$12/month; at 100,000 MAU, US$36/month (more CDN bandwidth, logging and monitoring). The cost-per-1,000-MAU falls from RM25.20 to RM1.51. If a shelter wants server-side batch scoring or managed hosting beyond the free tier, that sits inside the optional Pro tool and is priced separately.</p>' +
      '</div>' +
      '<div class="panel mt-20"><div class="panel-head"><div><span class="kicker no-line">Sensitivity &amp; risk</span><h2 style="font-family:var(--font-display);font-size:27px;margin-top:3px">What if the real world is less generous?</h2></div></div>' +
        '<div class="two-col"><div><div class="table-wrap"><table><thead><tr><th>Donor simulator scenario</th><th class="num">Always RM10</th><th class="num">Always RM20</th><th class="num">PawFund ML</th><th class="num">ML vs RM10</th></tr></thead><tbody>' +
          (A.donor.metadata.sensitivity || []).map((r) => '<tr class="' + (/Base/.test(r.Scenario) ? 'highlight-row' : '') + '"><td><strong>' + esc(r.Scenario) + '</strong></td><td class="num mono">' + rm(r['Always RM10']) + '</td><td class="num mono">' + rm(r['Always RM20']) + '</td><td class="num mono">' + rm(r['PawFund ML']) + '</td><td class="num mono">+' + rm(r['ML vs RM10']) + '</td></tr>').join('') +
          '</tbody></table></div><p class="fine mt-8">The policy keeps a positive lift over fixed RM10 even when supporters are less generous or more price-sensitive. Full per-moment figures and the OPE table are in the Model Lab.</p></div>' +
          '<div><div class="guard-grid" style="grid-template-columns:1fr">' +
            '<div class="guard-card"><span class="guard-ico">' + IC.chart + '</span><div><strong>Conversion lower than simulated</strong><p>Pilot A/B test before scale; if real lift is near zero, fall back to fixed RM10 and keep the transparency tools. Conservative case already assumes only 20% monthly participation.</p></div></div>' +
            '<div class="guard-card"><span class="guard-ico">' + IC.shield + '</span><div><strong>Payment fees or fraud</strong><p>Fees are passed through transparently; optional top-up improves shelter net. Production uses PSP fraud tools, velocity limits, 3-D Secure where relevant, and manual review of anomalies before payout.</p></div></div>' +
            '<div class="guard-card"><span class="guard-ico">' + IC.home + '</span><div><strong>Hosting cost creep</strong><p>No server-side inference, no raw dataset, no image hosting. CDN and static assets keep cost near RM25 per 1,000 MAU; a sponsored grant can cover the pilot.</p></div></div>' +
          '</div></div>' +
        '</div>' +
      '</div>' +
    '</section>';
  }

  function pilotHtml() {
    return '<section class="section"><div class="two-col">' +
      '<div class="panel"><div class="panel-head"><div><span class="kicker no-line">Pilot &amp; A/B test</span><h2 style="font-family:var(--font-display);font-size:28px;margin-top:3px">Earn the right to scale.</h2><p>Eight weeks with one or two verified shelters, then a pre-registered randomised test of the next-ask policy.</p></div></div>' +
        '<div class="pilot-steps">' +
          '<div class="pilot-step"><div class="ps-week">Weeks 1–2</div><strong>Shadow mode &amp; plumbing</strong><p>Verify shelters, connect sandbox PSP test keys, reconcile ledger to payouts, shadow-score listings without showing asks. Fix every mismatch before a donor sees a ringgit.</p></div>' +
          '<div class="pilot-step"><div class="ps-week">Weeks 3–6</div><strong>Randomised A/B/C</strong><p>Supporters starting a care moment are randomised 1:1:1 to fixed RM10, fixed RM20, or the PawFund policy. Primary metric: net raised per care moment. Pre-register the metric, sample-size calculation and stopping rules.</p></div>' +
          '<div class="pilot-step"><div class="ps-week">Week 7</div><strong>Read out &amp; check guardrails</strong><p>Compare arms on net per moment, conversion, average ask, refunds/complaints, quiet-mode use, unsubscribe rate and donor trust. Compare DR/IPS estimates with the synthetic simulator.</p></div>' +
          '<div class="pilot-step"><div class="ps-week">Week 8+</div><strong>Decide: scale, fix or stop</strong><p>Scale only if the policy beats fixed RM10 with a credible confidence interval and no guardrail breach. Otherwise ship fixed RM10, retrain quarterly, publish results and open to more shelters.</p></div>' +
        '</div>' +
        '<div class="callout mt-16" style="font-size:12.5px"><strong>Why an A/B test is non-negotiable:</strong> our headline +37% lift over RM10 comes from a synthetic simulator. It tells us the policy is mathematically sensible and worth testing — not that real donors will behave the same way. The pilot is how the project earns the claim.</div>' +
      '</div>' +
      '<div class="panel"><div class="panel-head"><div><span class="kicker no-line">Guardrails &amp; ethics</span><h2 style="font-family:var(--font-display);font-size:28px;margin-top:3px">Kind by design.</h2><p>Fundraising can easily slide into pressure or dark patterns. These are product rules, not slogans.</p></div></div>' +
        '<div class="guard-grid">' +
          '<div class="guard-card"><span class="guard-ico">' + IC.heart + '</span><div><strong>No pressure</strong><p>Fee top-ups and PawPal are opt-in and unticked by default for new givers. Every amount can be changed. Closing the window costs nothing.</p></div></div>' +
          '<div class="guard-card"><span class="guard-ico">' + IC.clock + '</span><div><strong>Nudge caps + Quiet mode</strong><p>At most one proactive prompt a day and four a week. Quiet mode switches all proactive prompts off. The ask only appears when a supporter starts a care moment.</p></div></div>' +
          '<div class="guard-card"><span class="guard-ico">' + IC.shield + '</span><div><strong>Privacy by minimisation</strong><p>The donor model uses giving history, recency, engagement, pet fit and pet priority — no age, gender, religion, ethnicity, income or health data. No card details are stored; production uses PSP-hosted fields.</p></div></div>' +
          '<div class="guard-card"><span class="guard-ico">' + IC.paw + '</span><div><strong>Fairness</strong><p>The risk score prioritises attention and fundraising. It never denies an adoption, sets a price for a pet, or appears as a public label outside the shelter’s review workflow. Error analysis is published and monitored by slice.</p></div></div>' +
          '<div class="guard-card"><span class="guard-ico">' + IC.chart + '</span><div><strong>Transparency</strong><p>Every receipt shows gift, fee, top-up, net and care days. The full ledger, code, model card and unit economics are open. Platform fee is RM0.</p></div></div>' +
          '<div class="guard-card"><span class="guard-ico">' + IC.home + '</span><div><strong>Data rules respected</strong><p>PetFinder.my starter data is used with credit; no raw rows or photos are shipped. No scraping or live querying. Only CC0 / CC BY / MIT / Apache assets and models are used.</p></div></div>' +
        '</div>' +
      '</div>' +
    '</div></section>';
  }

  function faqHtml() {
    const faqs = [
      ['Is any real money moving on this site?', 'No. This is a sandbox prototype: checkout, receipts, PawPal renewals and shelter payouts are simulations stored only in your browser. No bank, e-wallet or payment processor is contacted, and no card or bank credentials are collected.'],
      ['Who actually pays for PawFund?', 'Not the pets or the gifts. During the pilot, hosting (about RM25/month per 1,000 MAU) is sponsored or founder-funded. After the pilot, an optional shelter Pro tool (RM39/month, free in the pilot) plus CSR/foundation sponsorship covers hosting, security review and audit. PawFund takes RM0 from care gifts.'],
      ['How does money reach PetFinder.my, shelters and rescuers?', 'PetFinder.my is the distribution and trust partner, not a payment intermediary in this design. Gifts settle through a licensed PSP to verified shelter or rescuer accounts; pets and campaigns are linked to those accounts. PetFinder.my can receive a named CSR sponsorship for the programme and aggregate impact reporting, but donor gifts do not fund PetFinder.my’s operations and PawFund does not scrape or query its live listings.'],
      ['What happens when a campaign reaches its goal?', 'It stays visible as “Goal met”, and new gifts overflow automatically: first to the next highest-risk open campaign in the same shelter, then to the next overlooked pet across the network. If every open campaign is funded, the remainder goes to the shelter’s general care fund and is recorded on the ledger.'],
      ['Why use synthetic donor data?', 'A new product has no real donation log. A documented simulator with five donor segments, randomised logging and hidden conversion curves lets us compare policies honestly with IPS and doubly-robust estimators before touching real supporters. It is labelled synthetic everywhere; the pilot A/B test is the real test.'],
      ['Where does the risk score come from?', 'The real PetFinder.my Adoption Prediction starter dataset: 14,993 listings from 5,595 rescuers, target AdoptionSpeed = 4 (not adopted after 100 days). Five-fold GroupKFold by RescuerID; final model logistic regression + TF-IDF, out-of-fold AUC 0.7519, Brier 0.168, calibration error 0.95%.'],
      ['What does it cost to run for 1,000 active users?', 'About RM25.20 per month for hosting, CDN and a small allowance for domain/functions. Both machine-learning models run in the browser, so inference adds RM0 per request. Even the conservative scenario raises about RM200.82 net per month per 1,000 MAU — roughly 8× the infrastructure cost; the base scenario raises RM1,506.19.'],
      ['Can a supporter stop PawPal or prompts?', 'Yes. PawPal is opt-in, can be updated or cancelled at checkout, and the demo lets you run the next renewal on demand rather than charging automatically. Quiet mode pauses proactive prompts; the care-moment ask only appears when the supporter starts one.'],
      ['What is the Pro tool?', 'An optional shelter dashboard feature preview (batch CSV scoring, shown at the bottom of the Shelter Console). It runs locally in this prototype. In the business model it is RM39/month after a free pilot; the core shelter console, campaign pages and all supporter giving stay free.']
    ];
    return '<section class="section"><div class="section-head"><div><span class="kicker">Questions judges and donors ask</span><h2>Straight answers.</h2></div></div><div class="faq">' +
      faqs.map(([q, a], i) => '<details' + (i === 0 ? ' open' : '') + '><summary>' + esc(q) + '</summary><p>' + esc(a) + '</p></details>').join('') +
    '</div></section>';
  }

  function renderMoney() {
    const stats = overallStats();
    const live = '<div class="kpi-grid" style="margin-top:18px">' +
      '<div class="kpi accent"><div class="k-label">Sandbox gross raised</div><div class="k-value">' + rm0(stats.raised) + '</div><div class="k-sub">' + stats.gifts + ' ledger allocations across 3 shelters</div></div>' +
      '<div class="kpi"><div class="k-label">Net after fees</div><div class="k-value">' + rm0(stats.net) + '</div><div class="k-sub">' + stats.careDays.toFixed(1) + ' care days at RM5/day</div></div>' +
      '<div class="kpi"><div class="k-label">Paid out · sandbox</div><div class="k-value">' + rm0(stats.paid) + '</div><div class="k-sub">seed + simulated payouts</div></div>' +
      '<div class="kpi"><div class="k-label">Available to shelters</div><div class="k-value">' + rm0(stats.available) + '</div><div class="k-sub">net gifts − payouts</div></div>' +
      '<div class="kpi"><div class="k-label">Platform cut</div><div class="k-value">RM0</div><div class="k-sub">100% of gifts go to shelters, net of processing</div></div>' +
    '</div>';
    return '<section class="page-head"><div class="page-head-row"><div><span class="kicker">Operating model &amp; unit economics</span><h1>Where the money goes.</h1><p>PawFund is digital fundraising only: no physical goods, no logistics. Supporters give small amounts in a sandbox checkout, verified shelters receive the net, and the platform takes nothing from gifts. This page is the full money map, the cost model per 1,000 active users, the pilot test and the guardrails.</p></div></div>' +
      '<div class="trust-row"><span>' + IC.check + ' RM0 platform fee on gifts</span><span>' + IC.check + ' Sandbox payments, no card data</span><span>' + IC.check + ' Verified shelter payouts</span><span>' + IC.check + ' MIT code · CC BY 4.0 docs</span></div>' +
      live +
    '</section>' + flowHtml() + economicsHtml() + pilotHtml() + faqHtml();
  }

  PF.views.money = { render: renderMoney };
})();
