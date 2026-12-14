/* Kinds of days: the nine latent profiles, their time use, trend, people and states,
   and a "which day is yours?" tool that applies the fitted model in the browser. */
(async () => {
  "use strict";
  const S = window.SEL;
  let PR, YR, GR, AD, STS, MOD, RH, SLP, SLD;
  try {
    [PR, YR, GR, AD, STS, MOD, RH, SLP, SLD] = await Promise.all(["lpa_profiles", "lpa_year", "lpa_groups", "lpa_adjusted", "lpa_states", "lpa_model", "rhythm", "lpa_sleep", "lpa_sleep_dist"].map(S.csv));
  } catch (e) { S.fail(e); return; }
  const P = S.PROFILES;
  const ITEMS = [
    { k: "sleep", label: "Sleep", act: 1 }, { k: "pcare", label: "Other personal care", act: 2 }, { k: "work", label: "Work", act: 4 },
    { k: "educ_t", label: "Education", act: 5 }, { k: "hh", label: "Household work", act: 6 }, { k: "care", label: "Caring for others", act: 7 },
    { k: "shop", label: "Shopping and services", act: 8 }, { k: "eat", label: "Eating and drinking", act: 3 }, { k: "tv", label: "TV", act: 9 },
    { k: "leis", label: "Other leisure and sports", act: 10 }, { k: "trav", label: "Travel", act: 11 },
  ];
  const share = (k) => PR[k - 1].share;
  /* average day over all profiles (share-weighted means of profile means) */
  const avg = {};
  ITEMS.concat([{ k: "other" }]).forEach((it) => { avg[it.k] = PR.reduce((t, r) => t + r[it.k] * r.share / 100, 0); });
  const VIEWS = ["bars", "chrono", "logo", "modal", "heat"];
  const st = {
    k: S.PROFILES.some((p) => p.k === Number(S.param("p"))) ? Number(S.param("p")) : 1, tmode: "h",
    gdim: S.param("g") && S.param("g") !== "g_state" && GR.some((r) => r.dim === S.param("g")) ? S.param("g") : "g_age", gmode: "row", sprof: 7, sadj: "raw",
    cv: VIEWS.includes(S.param("cv")) ? S.param("cv") : "bars", lay: S.param("lay") === "stack" ? "stack" : "cards", sm: ["0", "2", "4"].includes(S.param("sm")) ? Number(S.param("sm")) : 2,
  };

  /* ---- small sequence views of one kind of day (from the 96 quarter-hour shares) ---- */
  const RK = {};
  P.forEach((p) => { RK[p.k] = RH.filter((x) => x.dim === "lpa" && x.g === p.k).sort((a, b) => a.s - b.s); });
  const LOG12 = Math.log2(12);
  const entropy = (q) => -q.reduce((t, v) => t + (v > 0 ? v * Math.log2(v) : 0), 0);
  const hourly = (rows) => Array.from({ length: 24 }, (_, h) => S.ACTS.map((a) => rows.slice(h * 4, h * 4 + 4).reduce((t, r) => t + (r[`sh${a.k}`] || 0), 0) / 400));
  const VIEW_INFO = {
    bars: { label: "Hours (stacked bar)", how: "Each bar is the average 24 hours of this kind of day, split by activity. It shows how much time, not when." },
    chrono: { label: "Through the day", how: "A chronogram (state distribution plot, from sequence analysis): at each moment from 4 a.m. to 4 a.m., the share of these days spent in each activity. Smoothed with a 30-minute kernel." },
    logo: { label: "Sequence logo", how: "Borrowed from genetics, where logos show which DNA letter dominates each position. Here each column is an hour; letter height is the share doing that activity, scaled by how predictable the hour is (information, in bits). Tall single letters = nearly everyone does the same thing; short mixed stacks = people's days diverge. S sleep, P personal care, E eating, W work, D education, H household, C caring, B shopping, T TV, L other leisure, R travel, O other." },
    modal: { label: "Modal state + entropy", how: "From sequence analysis (TraMineR). Top strip: the single most common activity at each quarter hour. Line below: transversal entropy, from 0 (everyone doing the same thing) to 1 (spread evenly across all 12 activities). Peaks mark the times these days differ most." },
    heat: { label: "Activity heat strip", how: "Like a gene-expression heat map or genome-browser track: one row per activity, one column per quarter hour, darker = more of these days in that activity at that moment." },
  };
  function logo(el, rows, h) {
    const W = Math.max(el.clientWidth || 240, 160), cw = W / 24, Hs = hourly(rows);
    let s = `<svg width="${W}" height="${h}" role="img" aria-label="Sequence logo by hour">`;
    Hs.forEach((q, i) => {
      const ic = LOG12 - entropy(q);
      let yb = h;
      const ord = q.map((v, j) => ({ v, a: S.ACTS[j] })).sort((a, b) => a.v - b.v);
      ord.forEach(({ v, a }) => {
        const hh = v * ic / LOG12 * h;
        if (hh < 1.2) return;
        s += `<text transform="translate(${i * cw + 0.5},${yb}) scale(1,${hh / 7.2})" font-size="10" font-family="Arial,sans-serif" font-weight="700" style="fill:${a.c}" textLength="${cw - 1}" lengthAdjust="spacingAndGlyphs">${a.ltr}</text>`;
        yb -= hh;
      });
      const top = ord.slice(-3).reverse().filter((o) => o.v >= 0.02);
      s += `<rect x="${i * cw}" y="0" width="${cw}" height="${h}" fill="transparent" data-tip="${S.esc(`${S.clock(i * 60)}-${S.clock(i * 60 + 60)}: information ${S.fmt(ic, 2)} of ${S.fmt(LOG12, 2)} bits\n${top.map((o) => `${o.a.label}: ${S.fmt(100 * o.v, 0)}%`).join("\n")}`)}"/>`;
    });
    el.innerHTML = `${s}</svg>`;
  }
  function modal(el, rows, h) {
    const W = Math.max(el.clientWidth || 240, 160), cw = W / 96, hs = Math.round(h * 0.42), sm = S.smoothSlots(rows, 1);
    let s = `<svg width="${W}" height="${h}" role="img" aria-label="Modal activity and entropy">`;
    const en = sm.map((r) => entropy(S.ACTS.map((a) => (r[`sh${a.k}`] || 0) / 100)) / LOG12);
    sm.forEach((r, i) => {
      const m = S.ACTS.reduce((b, a) => ((r[`sh${a.k}`] || 0) > (r[`sh${b.k}`] || 0) ? a : b), S.ACTS[0]);
      s += `<rect x="${i * cw}" y="0" width="${cw + 0.4}" height="${hs}" fill="${m.c}" data-tip="${S.esc(`${S.clock(r.s * 15)}: most common ${m.label} (${S.fmt(r[`sh${m.k}`], 0)}%)\nEntropy ${S.fmt(en[i], 2)}`)}"/>`;
    });
    const y0 = hs + 3, eh = h - y0, yy = (v) => y0 + eh * (1 - v);
    s += `<rect x="0" y="${y0}" width="${W}" height="${eh}" fill="#f4f6f8"/>`;
    s += `<path d="M0,${yy(0)}${en.map((v, i) => `L${(i + 0.5) * cw},${yy(v)}`).join("")}L${W},${yy(0)}Z" fill="${S.NAVY}" opacity=".18"/>`;
    s += `<path d="M${en.map((v, i) => `${(i + 0.5) * cw},${yy(v)}`).join("L")}" fill="none" stroke="${S.NAVY}" stroke-width="1.4"/>`;
    s += `<line x1="0" x2="${W}" y1="${yy(0.5)}" y2="${yy(0.5)}" stroke="#fff" stroke-dasharray="2 2"/>`;
    el.innerHTML = `${s}</svg>`;
  }
  function heat(el, rows, h) {
    const W = Math.max(el.clientWidth || 240, 160), cw = W / 96, rh = h / 12;
    let s = `<svg width="${W}" height="${h}" role="img" aria-label="Activity heat strip">`;
    S.ACTS.forEach((a, j) => {
      s += `<rect x="0" y="${j * rh}" width="${W}" height="${rh - 0.5}" fill="#f4f6f8"/>`;
      rows.forEach((r, i) => {
        const v = (r[`sh${a.k}`] || 0) / 100;
        if (v < 0.01) return;
        s += `<rect x="${i * cw}" y="${j * rh}" width="${cw + 0.4}" height="${rh - 0.5}" fill="${a.c}" opacity="${Math.min(1, Math.sqrt(v)).toFixed(2)}" data-tip="${S.esc(`${a.label}, ${S.clock(r.s * 15)}: ${S.fmt(100 * v, 0)}%`)}"/>`;
      });
    });
    el.innerHTML = `${s}</svg>`;
  }
  function mini(el, k, view, h) {
    const r = PR[k - 1], rows = RK[k];
    if (view === "bars") { S.dayBar(el, ITEMS.map((it) => ({ v: r[it.k] * 60, c: S.ACTS[it.act - 1].c, label: it.label, short: "" })).concat([{ v: r.other * 60, c: S.ACTS[11].c, label: "Other", short: "" }]), { title: P[k - 1].name }); return; }
    if (view === "chrono") { S.tempogram(el, rows, { h, bare: true, smooth: 2, title: P[k - 1].name }); return; }
    if (view === "logo") { logo(el, rows, h); return; }
    if (view === "modal") { modal(el, rows, h); return; }
    heat(el, rows, h);
  }
  /* clock axis under the stacked tracks */
  function clockAxis(el) {
    const W = Math.max(el.clientWidth || 400, 160);
    let s = `<svg width="${W}" height="16">`;
    for (let hr = 0; hr <= 24; hr += 3) s += `<text class="m" x="${Math.min(W - 14, Math.max(14, W * hr / 24))}" y="12" font-size="10" text-anchor="middle">${S.clock(hr * 60)}</text>`;
    el.innerHTML = `${s}</svg>`;
  }
  function hourAxis(el) {
    const W = Math.max(el.clientWidth || 400, 160);
    let s = `<svg width="${W}" height="16">`;
    for (let hr = 0; hr <= 24; hr += 4) s += `<text class="m" x="${Math.min(W - 10, Math.max(10, W * hr / 24))}" y="12" font-size="10" text-anchor="middle">${hr} h</text>`;
    el.innerHTML = `${s}</svg>`;
  }

  /* ---- cards or stacked tracks ---- */
  S.seg(S.$("cview"), VIEWS.map((v) => ({ v, label: VIEW_INFO[v].label })), st.cv, (v) => { st.cv = v; cards(); });
  S.seg(S.$("clay"), [{ v: "cards", label: "Cards" }, { v: "stack", label: "Stacked, aligned" }], st.lay, (v) => { st.lay = v; cards(); });
  function cards() {
    S.$("chow").innerHTML = `<b>How to read it:</b> ${S.esc(VIEW_INFO[st.cv].how)}`;
    S.$("ckey").innerHTML = st.cv === "modal" ? `${S.ACTS.map((a) => `<span><i style="background:${a.c}"></i>${a.label}</span>`).join("")}<span><i style="background:${S.NAVY};opacity:.5"></i>Entropy (0-1)</span>` : S.ACTS.map((a) => `<span><i style="background:${a.c}"></i>${st.cv === "logo" ? `<b>${a.ltr}</b> ` : ""}${a.label}</span>`).join("");
    const isStack = st.lay === "stack";
    S.$("cards").hidden = isStack;
    S.$("stack").hidden = !isStack;
    if (!isStack) {
      const h = { bars: 0, chrono: 64, logo: 64, modal: 56, heat: 60 }[st.cv];
      S.$("cards").innerHTML = P.map((p) => `<article class="prof${p.k === st.k ? " sel" : ""}" style="--c:${p.c}" data-k="${p.k}" tabindex="0" role="button" aria-pressed="${p.k === st.k}" aria-label="${S.esc(p.name)}: show details below">
        <div style="display:flex;justify-content:space-between;align-items:baseline"><h3><span class="num" style="--c:${p.c}">${p.k}</span>${S.esc(p.name)}</h3><span class="pct">${S.fmt(share(p.k), 0)}%</span></div>
        <div id="mini${p.k}" class="mini"></div><p>${S.esc(p.plain)}</p>
        <span class="go-sel">${p.k === st.k ? "Showing below ↓" : "Click to see details"}</span></article>`).join("");
      P.forEach((p) => mini(S.$(`mini${p.k}`), p.k, st.cv, h));
    } else {
      const h = { bars: 0, chrono: 46, logo: 46, modal: 40, heat: 48 }[st.cv];
      S.$("stack").innerHTML = `<div class="tracks">${P.map((p) => `<div class="track${p.k === st.k ? " sel" : ""}" data-k="${p.k}" tabindex="0" role="button" aria-pressed="${p.k === st.k}" style="--c:${p.c}">
        <div class="tl"><span class="num" style="--c:${p.c}">${p.k}</span>${S.esc(p.short)}</div><div class="tc" id="trk${p.k}"></div><div class="tp">${S.fmt(share(p.k), 0)}%</div></div>`).join("")}
        <div class="track ax"><div class="tl"></div><div class="tc" id="trkax"></div><div class="tp"></div></div></div>`;
      P.forEach((p) => mini(S.$(`trk${p.k}`), p.k, st.cv, h));
      (st.cv === "bars" ? hourAxis : clockAxis)(S.$("trkax"));
    }
    S.setParams({ cv: st.cv === "bars" ? null : st.cv, lay: isStack ? "stack" : null });
  }
  const pick = (c, scroll) => { st.k = Number(c.dataset.k); cards(); profile(); if (scroll) S.$("sel-panel").scrollIntoView({ behavior: "smooth", block: "start" }); };
  ["cards", "stack"].forEach((id) => {
    S.$(id).addEventListener("click", (e) => { const c = e.target.closest("[data-k]"); if (c) pick(c, true); });
    S.$(id).addEventListener("keydown", (e) => { const c = e.target.closest("[data-k]"); if (c && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); pick(c, false); } });
  });
  S.seg(S.$("psmooth"), [{ v: 0, label: "Raw 15-minute steps" }, { v: 2, label: "Smoothed (30-min kernel)" }, { v: 4, label: "Smoother (60-min)" }], st.sm, (v) => { st.sm = Number(v); profile(); });

  /* ---- one profile ---- */
  function profile() {
    const p = P[st.k - 1], r = PR[st.k - 1];
    S.$("sel-panel").style.setProperty("--c", p.c);
    S.$("ptitle").innerHTML = `<span class="num" style="--c:${p.c}">${p.k}</span>${S.esc(p.name)}: ${S.fmt(r.share, 1)}% of all days`;
    S.$("pdesc").innerHTML = `${S.esc(p.plain)} <span class="tech cap">Average posterior probability of assignment (AvePP) ${S.fmt(r[`av${p.k}`], 2)}; ${S.int(r.n)} diaries assigned modally.</span>`;
    S.bars(S.$("phours"), ITEMS.map((it) => ({ label: it.label, v: r[it.k], ref: avg[it.k], color: p.c, text: `${S.fmt(r[it.k], 1)} h`, tip: `${it.label}: ${S.hm(r[it.k] * 60)} on these days (all days: ${S.hm(avg[it.k] * 60)})\n${S.fmt(r[`a_${it.k}`], 0)}% of these days include any` })), { lab: 170, rh: 22, title: "Hours per day" });
    /* how to read: worked example from the activity that most sets this kind of day apart */
    const big = ITEMS.slice().sort((a, b) => Math.abs(r[b.k] - avg[b.k]) - Math.abs(r[a.k] - avg[a.k]))[0];
    S.howto("hw-hours", big ? `<p>Each bar is the average <b>hours per day</b> spent on an activity on days of this kind. The short <b style="color:#8a6d16">gold mark</b> on each row is the average across <b>all</b> days, so a bar that runs past its gold mark means more time than usual, and one that stops short means less.</p>
      <p><b>Example:</b> on "${S.esc(p.name)}" days, people spend ${S.fmt(r[big.k], 1)} hours on ${S.esc(S.lc(big.label))}, against ${S.fmt(avg[big.k], 1)} hours on the average day, so the bar ${r[big.k] > avg[big.k] ? "runs well past" : "stops well short of"} its gold mark. That is the biggest difference for this kind of day.</p>` : "");
    S.tempogram(S.$("ptempo"), RK[p.k], { h: 250, smooth: st.sm, title: `Time of day, ${p.name}` });
    S.$("ptcap").textContent = st.sm ? `Shares smoothed with a Gaussian kernel (SD ${st.sm * 15} minutes) across neighboring quarter hours; at each moment they still add to 100%. Diaries record clock times, so many activities start on the hour, which makes the raw view step-shaped.` : "Raw shares for each 15-minute slot, as recorded.";
    S.setParams({ sm: st.sm === 2 ? null : st.sm });
    S.$("tkey").innerHTML = S.ACTS.map((a) => `<span><i style="background:${a.c}"></i>${a.label}</span>`).join("");
    const co = [
      ["Weekend or holiday days", r.co_weekend, "%"], ["Women", r.co_female, "%"], ["Average age", r.co_teage, " yrs"], ["Employed", r.co_employed, "%"],
      ["Child under 18 at home", r.co_haskid, "%"], ["Married", r.co_married, "%"], ["Bachelor's degree (ages 25+)", r.co_college, "%"], ["Aged 65 or older", r.co_age65, "%"],
    ];
    const allco = {};
    ["co_weekend", "co_female", "co_teage", "co_employed", "co_haskid", "co_married", "co_college", "co_age65"].forEach((c) => { allco[c] = PR.reduce((t, x) => t + x[c] * x.share / 100, 0); });
    const ac = Object.values(allco);
    S.$("pwho").innerHTML = `<table class="t"><tr><th></th><th class="n">These days</th><th class="n">All days</th></tr>${co.map((c, i) => `<tr><td>${c[0]}</td><td class="n"><b>${S.fmt(c[1], 0)}${c[2]}</b></td><td class="n">${S.fmt(ac[i], 0)}${c[2]}</td></tr>`).join("")}</table><p class="cap">"All days" is approximate (share-weighted average of the profiles). More characteristics below.</p>`;
    S.lineChart(S.$("ptrend"), [{ name: p.short, color: p.c, pts: YR.map((y) => ({ x: y.year, y: y[`pp${p.k}`], lo: y[`pp${p.k}`] - 1.96 * y[`se${p.k}`], hi: y[`pp${p.k}`] + 1.96 * y[`se${p.k}`], tip: `${S.fmt(y[`pp${p.k}`], 1)}% of days` })) }], { ylab: "% of days", breakAt: 2020, zero: false, h: 240 });
    sleepTimes(p);
    S.setParams({ p: st.k });
  }

  /* ---- sleep timing: wake time, bedtime, the waking day ---- */
  /* minutes after 4:00 a.m. -> "6:18 a.m." */
  const tclock = (m) => {
    const t = Math.round(240 + m) % 1440, h = Math.floor(t / 60), mm = t % 60;
    return `${h % 12 === 0 ? 12 : h % 12}:${String(mm).padStart(2, "0")} ${h < 12 ? "a.m." : "p.m."}`;
  };
  const SL = {};
  SLP.forEach((r) => { SL[r.k] = r; });
  const dist = (k, what) => {
    const v = SLD.filter((r) => r.k === k && r.what === what).sort((a, b) => a.bin - b.bin).map((r) => r.pct);
    const bw = 1.5, K = 5, out = [];
    for (let i = 0; i < 96; i++) {
      let num = 0, den = 0;
      for (let j = -K; j <= K; j++) { if (v[i + j] == null) continue; const w = Math.exp(-0.5 * (j / bw) ** 2); num += w * v[i + j]; den += w; }
      out.push(num / den);
    }
    return out;
  };
  function sleepTimes(p) {
    const r = SL[p.k], a = SL[0];
    const diff = (x, y) => { const d = Math.round(x - y); return d === 0 ? "same as" : `${Math.abs(d)} min ${d > 0 ? "later than" : "earlier than"}`; };
    S.$("psleep").innerHTML = `<div class="stiles">
      <div class="stile"><div class="big">${tclock(r.wake)}</div><div>average wake-up time</div><div class="cap">${diff(r.wake, a.wake)} all days (${tclock(a.wake)})<span class="tech"> · SE ${S.fmt(r.se_wake, 1)} min · median ${tclock(r.md_wake)}</span></div></div>
      <div class="stile"><div class="big">${tclock(r.bed)}</div><div>average bedtime</div><div class="cap">${diff(r.bed, a.bed)} all days (${tclock(a.bed)})<span class="tech"> · SE ${S.fmt(r.se_bed, 1)} min · median ${tclock(r.md_bed)}</span></div></div>
      <div class="stile"><div class="big">${S.hm(r.night)}</div><div>night's sleep from bedtime</div><div class="cap">all days: ${S.hm(a.night)}<span class="tech"> · SE ${S.fmt(r.se_night, 1)} min</span></div></div></div>`;
    /* distributions of wake and bed times over the diary day */
    const el = S.$("psleepd"), W = Math.max(el.clientWidth || 520, 240), H = 170, L = 10, R = 10, T = 10, B = 26;
    const curves = [[dist(p.k, 1), "#c4a447", "Wake-up"], [dist(p.k, 2), S.NAVY, "Bedtime"]];
    const ref = [dist(0, 1), dist(0, 2)];
    const mx = Math.max(...curves.flatMap((c) => c[0]), ...ref.flat());
    const x = (b) => L + (W - L - R) * (b + 0.5) / 96, y = (v) => T + (H - T - B) * (1 - v / mx);
    let s = `<svg width="${W}" height="${H}" role="img" aria-label="Distribution of wake and bed times">`;
    for (let hr = 0; hr <= 24; hr += 3) s += `<line class="ax" x1="${x(hr * 4 - 0.5)}" x2="${x(hr * 4 - 0.5)}" y1="${T}" y2="${H - B}"/><text class="m" x="${Math.min(W - 16, Math.max(16, x(hr * 4 - 0.5)))}" y="${H - 8}" font-size="10.5" text-anchor="middle">${S.clock(hr * 60)}</text>`;
    ref.forEach((c, i) => { s += `<path d="M${c.map((v, b) => `${x(b)},${y(v)}`).join("L")}" fill="none" stroke="${curves[i][1]}" stroke-width="1.3" stroke-dasharray="4 3" opacity=".7"/>`; });
    curves.forEach(([c, col]) => {
      s += `<path d="M${x(0)},${y(0)}L${c.map((v, b) => `${x(b)},${y(v)}`).join("L")}L${x(95)},${y(0)}Z" fill="${col}" opacity=".22"/>`;
      s += `<path d="M${c.map((v, b) => `${x(b)},${y(v)}`).join("L")}" fill="none" stroke="${col}" stroke-width="2.2"/>`;
    });
    [[r.wake, "#c4a447"], [r.bed, S.NAVY]].forEach(([m, col]) => { s += `<line x1="${x(m / 15 - 0.5)}" x2="${x(m / 15 - 0.5)}" y1="${T}" y2="${H - B}" stroke="${col}" stroke-width="1.5"/>`; });
    for (let b = 0; b < 96; b++) s += `<rect x="${x(b - 0.5)}" y="${T}" width="${x(1) - x(0)}" height="${H - T - B}" fill="transparent" data-tip="${S.esc(`${S.clock(b * 15)}-${S.clock(b * 15 + 15)}\nWaking up: ${S.fmt(curves[0][0][b], 1)}% of these days (all days ${S.fmt(ref[0][b], 1)}%)\nGoing to sleep: ${S.fmt(curves[1][0][b], 1)}% (all days ${S.fmt(ref[1][b], 1)}%)`)}"/>`;
    el.innerHTML = `${s}</svg>`;
    /* the waking day of all nine kinds of days */
    const ew = S.$("pwindow"), W2 = Math.max(ew.clientWidth || 520, 280), lab = 165, rh = 24, H2 = 9 * rh + 26;
    const x2 = (m) => lab + (W2 - lab - 12) * m / 1440;
    let t = `<svg width="${W2}" height="${H2}" role="img" aria-label="Average wake-up time and bedtime, all nine kinds of days">`;
    for (let hr = 0; hr <= 24; hr += 3) t += `<line class="ax" x1="${x2(hr * 60)}" x2="${x2(hr * 60)}" y1="0" y2="${H2 - 20}"/><text class="m" x="${Math.min(W2 - 16, x2(hr * 60))}" y="${H2 - 6}" font-size="10.5" text-anchor="middle">${S.clock(hr * 60)}</text>`;
    P.forEach((q, i) => {
      const z = SL[q.k], yy = i * rh + rh / 2, on = q.k === p.k;
      t += `<g data-k="${q.k}" style="cursor:pointer" data-tip="${S.esc(`${q.name}\nAverage wake-up ${tclock(z.wake)} (±${S.fmt(1.96 * z.se_wake, 0)} min), bedtime ${tclock(z.bed)} (±${S.fmt(1.96 * z.se_bed, 0)} min)\nAwake for about ${S.hm(z.bed - z.wake)} between them\nClick to show this kind of day`)}">`;
      t += `<rect x="0" y="${yy - rh / 2}" width="${W2}" height="${rh}" fill="${on ? "var(--tip)" : "transparent"}"/>`;
      t += `<text x="${lab - 8}" y="${yy + 4}" font-size="12" text-anchor="end"${on ? ' font-weight="700"' : ""}>${q.k}. ${S.esc(q.short)}</text>`;
      t += `<line x1="${x2(z.wake)}" x2="${x2(z.bed)}" y1="${yy}" y2="${yy}" stroke="${q.c}" stroke-width="${on ? 8 : 6}" stroke-linecap="round" opacity="${on ? 1 : 0.75}"/>`;
      t += `<circle cx="${x2(z.wake)}" cy="${yy}" r="4.5" fill="#fff" stroke="#c4a447" stroke-width="2"/><circle cx="${x2(z.bed)}" cy="${yy}" r="4.5" fill="#fff" stroke="${S.NAVY}" stroke-width="2"/></g>`;
    });
    ew.innerHTML = `${t}</svg>`;
    S.$("pslcap").innerHTML = `Wake-up time is when the sleep that opens the diary at 4 a.m. ends; bedtime is when the sleep that carries past 4 a.m. the next morning begins. ${S.fmt(r.p_wake, 0)}% of these days begin asleep at 4 a.m. and ${S.fmt(r.p_bed, 0)}% end asleep; days without those blocks (night shifts, all-nighters) are left out of each average. Curves are smoothed with a Gaussian kernel (SD about 22 minutes); dashed lines are all days. Averages use posterior probabilities as weights; ±1.96 SE from 160 replicate weights.`;
  }
  S.$("pwindow").addEventListener("click", (e) => { const g = e.target.closest("[data-k]"); if (g) { st.k = Number(g.dataset.k); cards(); profile(); } });

  /* ---- all nine by year ---- */
  function years() {
    S.$("ykey").innerHTML = P.map((p) => `<span><i style="background:${p.c}"></i>${p.k}. ${S.esc(p.short)}</span>`).join("");
    S.lineChart(S.$("years"), P.map((p) => ({ name: `${p.k}. ${p.short}`, color: p.c, pts: YR.map((y) => ({ x: y.year, y: y[`pp${p.k}`], lo: y[`pp${p.k}`] - 1.96 * y[`se${p.k}`], hi: y[`pp${p.k}`] + 1.96 * y[`se${p.k}`], tip: `${S.fmt(y[`pp${p.k}`], 1)}%` })) })), { ylab: "% of all diary days", breakAt: 2020, h: 360, bands: false });
    S.$("ycap").innerHTML = S.caption("Mean posterior probability of each profile by diary year, weighted. Bands are left off here so the nine lines stay readable; the single-profile chart above shows 95% intervals from the 160 replicate weights (holding the profile model fixed). 2020 is shaded (10 months of diaries).");
  }

  /* ---- profiles by time use ---- */
  S.seg(S.$("tmode"), [{ v: "h", label: "Hours per day" }, { v: "a", label: "% of days with any" }], st.tmode, (v) => { st.tmode = v; theat(); });
  function theat() {
    const val = (r, it) => (st.tmode === "h" ? r[it.k] : r[`a_${it.k}`]);
    let h = `<table class="heat"><tr><th class="r"></th>${ITEMS.map((it) => `<th class="c">${it.label}</th>`).join("")}</tr>`;
    P.forEach((p) => {
      const r = PR[p.k - 1];
      h += `<tr><td class="r"><span class="num" style="--c:${p.c}">${p.k}</span>${S.esc(p.short)}</td>`;
      ITEMS.forEach((it) => {
        const col = PR.map((x) => val(x, it)), lo = Math.min(...col), hi = Math.max(...col), v = val(r, it);
        const bg = S.binColor(v, lo, hi + 1e-9), fg = (v - lo) / ((hi - lo) || 1) > 0.55 ? "#fff" : "#24313b";
        h += `<td style="background:${bg};color:${fg}" data-tip="${S.esc(`${p.name}\n${it.label}: ${st.tmode === "h" ? S.hm(v * 60) : `${S.fmt(v, 0)}% of days`}`)}">${st.tmode === "h" ? S.fmt(v, 1) : S.fmt(v, 0)}</td>`;
      });
      h += "</tr>";
    });
    S.$("theat").innerHTML = `${h}</table>`;
  }

  /* ---- profiles by people ---- */
  const DIMS = [...new Map(GR.map((r) => [r.dim, r.dlab])).entries()].filter(([d]) => d !== "g_state").map(([d, l]) => ({ v: d, label: l }));
  S.options(S.$("gdim"), DIMS, st.gdim);
  const hasAdj = (dim) => { const rv = dim.replace(/^g_/, "r_"), a = AD.filter((x) => x.var === rv), g = GR.filter((x) => x.dim === dim); return a.length && a.length === g.length ? a : null; };
  function gmodes() {
    const opts = [{ v: "row", label: "Mix of days in each group" }, { v: "lift", label: "Over- and under-represented" }];
    if (hasAdj(st.gdim)) opts.push({ v: "adj", label: "Adjusted for other traits" });
    if (!opts.find((o) => o.v === st.gmode)) st.gmode = "row";
    S.seg(S.$("gmode"), opts, st.gmode, (v) => { st.gmode = v; groups(); });
  }
  function groups() {
    const rows = GR.filter((r) => r.dim === st.gdim).sort((a, b) => a.g - b.g);
    const adj = hasAdj(st.gdim);
    const el = S.$("gchart");
    if (st.gmode === "lift") {
      let h = `<div class="scroll"><table class="heat"><tr><th class="r"></th>${P.map((p) => `<th class="c">${p.k}. ${S.esc(p.short)}</th>`).join("")}<th class="c">Diaries</th></tr>`;
      rows.forEach((r) => {
        h += `<tr><td class="r">${S.esc(r.glab)}</td>`;
        P.forEach((p) => {
          const l = r[`lift${p.k}`], z = l == null ? null : Math.log2(l);
          const bg = S.divColor(z, 1.2), fg = z != null && Math.abs(z) > 0.75 ? "#fff" : "#24313b";
          h += `<td style="background:${bg};color:${fg}" data-tip="${S.esc(`${r.glab}, ${p.name}\n${S.fmt(r[`row${p.k}`], 1)}% of this group's days (all days ${S.fmt(share(p.k), 1)}%)\n${S.fmt(l, 2)} times the national share`)}">${S.fmt(l, 1)}×</td>`;
        });
        h += `<td class="n" style="font-size:11.5px;color:var(--muted)">${S.int(r.n)}</td></tr>`;
      });
      el.innerHTML = `${h}</table></div>`;
      S.$("gkey").innerHTML = `<span><i style="background:${S.DIVERGE[0]}"></i>Fewer of these days than average</span><span><i style="background:${S.DIVERGE[3]};border:1px solid #ddd"></i>About average (1×)</span><span><i style="background:${S.DIVERGE[6]}"></i>More than average</span>`;
    } else {
      const src = st.gmode === "adj" ? adj : rows;
      const lab = (i) => rows[i] ? rows[i].glab : src[i].glab;
      el.innerHTML = src.map((r, i) => {
        const vals = P.map((p) => (st.gmode === "adj" ? r[`a${p.k}`] : r[`row${p.k}`]));
        const tot = vals.reduce((t, v) => t + (v || 0), 0) || 100;
        return `<div style="display:grid;grid-template-columns:220px 1fr 70px;gap:8px;align-items:center;font-size:12.5px;margin:4px 0"><span>${S.esc(lab(i))}</span><div class="daybar" style="height:24px">${vals.map((v, j) => `<div style="width:${100 * v / tot}%;background:${P[j].c}" class="${S.dark(P[j].c) ? "" : "dk"}" data-tip="${S.esc(`${lab(i)}\n${P[j].name}: ${S.fmt(v, 1)}% of days${st.gmode === "adj" ? " (adjusted)" : ` (SE ${S.fmt(rows[i][`se_row${j + 1}`], 2)})`}\nAll days: ${S.fmt(share(j + 1), 1)}%`)}">${v / tot > 0.08 ? S.fmt(v, 0) : ""}</div>`).join("")}</div><span class="cap">${rows[i] ? `${S.int(rows[i].n)} diaries` : ""}</span></div>`;
      }).join("") + `<div style="display:grid;grid-template-columns:220px 1fr 70px;gap:8px;align-items:center;font-size:12.5px;margin:8px 0 0"><b>All days</b><div class="daybar" style="height:24px">${P.map((p) => `<div style="width:${share(p.k)}%;background:${p.c}" class="${S.dark(p.c) ? "" : "dk"}">${S.fmt(share(p.k), 0)}</div>`).join("")}</div><span></span></div>`;
      S.$("gkey").innerHTML = P.map((p) => `<span><i style="background:${p.c}"></i>${p.k}. ${S.esc(p.short)}</span>`).join("");
    }
    /* plain-language highlight: the largest over-representation */
    let best = null;
    rows.forEach((r) => P.forEach((p) => { const l = r[`lift${p.k}`]; if (r.n >= 300 && l != null && (!best || l > best.l)) best = { l, r, p }; }));
    S.$("gplain").innerHTML = best ? `<b>Biggest contrast:</b> among people in the group "${S.esc(best.r.glab)}", ${S.fmt(best.r[`row${best.p.k}`], 0)}% of days are the kind "${S.esc(best.p.name)}", ${S.fmt(best.l, 1)} times the share among all days (${S.fmt(share(best.p.k), 0)}%).` : "";
    S.$("gcap").innerHTML = S.caption(`${st.gmode === "adj" ? "Adjusted shares are predictions from linear models of each profile's posterior probability on sex, age, race and Hispanic origin, nativity, education, enrollment, partner, youngest child, household size, tenure, work status, income quarter, metro status, region, type of day, season and year, holding the other characteristics at their sample distribution. They show differences that remain at the same work status, age and so on; they are descriptive, not causal. " : st.gmode === "lift" ? "Each cell: the group's share of days of that kind divided by the share among all days. 2× means twice as common as average. " : "Each bar: how this group's diary days split across the nine kinds of days (row percentages; posterior probabilities as fractional memberships). "}Weights rescaled so every diary year counts equally; standard errors from 160 replicate weights. Some characteristics are measured only for subgroups (shown in the label).`, "BLS ATUS 2003-2025; latent profile model and group estimates by the Social Ecology Lab (14_lpa_who.do).");
    S.setParams({ g: st.gdim });
  }
  S.$("gdim").addEventListener("change", () => { st.gdim = S.$("gdim").value; gmodes(); groups(); });

  /* ---- states ---- */
  S.options(S.$("sprof"), P.map((p) => ({ v: p.k, label: `${p.k}. ${p.name}` })), st.sprof);
  S.seg(S.$("sadj"), [{ v: "raw", label: "As observed" }, { v: "adj", label: "Adjusted" }], st.sadj, (v) => { st.sadj = v; smap(); });
  function smap() {
    const k = st.sprof, vals = {}, R = {};
    STS.forEach((r) => { const v = st.sadj === "adj" ? r[`a${k}`] : r[`row${k}`]; vals[r.gestfips] = v; R[r.gestfips] = r; });
    S.tileMap(S.$("smap"), vals, { d: 1, title: P[k - 1].name, tip: (f) => { const r = R[f]; if (!r) return S.STATES[f].name; const v = vals[f], se = st.sadj === "adj" ? r[`se_a${k}`] : r[`se_row${k}`]; return `${S.STATES[f].name}: ${S.fmt(v, 1)}% of days (95% CI ${S.fmt(v - 1.96 * se, 1)}-${S.fmt(v + 1.96 * se, 1)})\nNational: ${S.fmt(share(k), 1)}%\n${S.int(r.n)} diaries`; } });
    S.$("scap").innerHTML = `${st.sadj === "adj" ? "Adjusted: what each state's share would be with the nation's mix of age, work, income, family and other traits." : "As observed: raw share of the state's diary days, 2003-2025."} Small states rest on 500-1,000 diaries, so their intervals are wide.`;
  }
  S.$("sprof").addEventListener("change", () => { st.sprof = Number(S.$("sprof").value); smap(); });

  /* ---- which day is yours? ---- */
  const par = { cp: [], p: [], mu: [], s2: [] };
  MOD.forEach((r) => { const v = P.map((p) => r[`LPAM${p.k}`]); if (r.par === "cp") par.cp = v; else par[r.par][r.item - 1] = v; });
  const PRESETS = {
    work: [7, 1, 8.5, 0, 1, 0.3, 0.3, 1, 1.5, 1, 1.4],
    student: [8.5, 0.8, 0, 7.5, 0.4, 0, 0.1, 1, 1.3, 2.4, 1.1],
    lazy: [10, 0.5, 0, 0, 1, 0, 0, 1.2, 7, 2.5, 0],
    mine: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  };
  S.$("quiz").innerHTML = ITEMS.map((it, i) => `<label>${it.label} (hours)<input type="number" min="0" max="24" step="0.25" data-i="${i}" value="${PRESETS.work[i]}"></label>`).join("");
  function quiz() {
    const hrs = [...S.$("quiz").querySelectorAll("input")].map((x) => Math.max(0, Number(x.value) || 0));
    const tot = hrs.reduce((t, v) => t + v, 0);
    S.$("qsum").innerHTML = `Total: <b>${S.fmt(tot, 2)} hours</b>${tot > 24.01 ? ' <span style="color:#9c4a33">(more than 24, please lower something)</span>' : tot < 18 ? " (well under 24: add what you can, the rest counts as unlisted)" : ""}`;
    if (tot === 0) { S.$("qres").innerHTML = ""; return; }
    const L = P.map((p, k) => {
      let l = Math.log(par.cp[k]);
      hrs.forEach((h, d) => {
        const pr = Math.min(Math.max(par.p[d][k], 1e-9), 1 - 1e-9);
        if (h > 0) {
          const y = Math.log(h * 60), mu = par.mu[d][k], s2 = par.s2[d][k];
          l += Math.log(pr) - 0.5 * Math.log(2 * Math.PI * s2) - (y - mu) ** 2 / (2 * s2);
        } else l += Math.log(1 - pr);
      });
      return l;
    });
    const mx = Math.max(...L), e = L.map((l) => Math.exp(l - mx)), s = e.reduce((t, v) => t + v, 0), post = e.map((v) => v / s);
    const order = P.map((p, i) => ({ p, v: post[i] })).sort((a, b) => b.v - a.v);
    const top = order[0];
    S.$("qres").innerHTML = `<div class="say" style="border-left-color:${top.p.c}"><b>Your day looks most like:</b> <span class="num" style="--c:${top.p.c}">${top.p.k}</span><b>${S.esc(top.p.name)}</b> (${S.fmt(100 * top.v, 0)}% probability). ${S.esc(top.p.plain)} About ${S.fmt(share(top.p.k), 0)}% of American days are like this.</div>` +
      order.filter((o) => o.v >= 0.005).map((o) => `<div style="display:grid;grid-template-columns:200px 1fr 46px;gap:6px;align-items:center;font-size:12.5px;margin:4px 0"><span><span class="num" style="--c:${o.p.c}">${o.p.k}</span>${S.esc(o.p.short)}</span><div class="meter"><i style="width:${100 * o.v}%;background:${o.p.c}"></i></div><span style="text-align:right">${S.fmt(100 * o.v, 0)}%</span></div>`).join("") +
      `<p class="cap">The model compares your hours with each kind of day, including whether you did each activity at all. This is the same calculation that assigned every diary in the survey. Nothing you enter leaves your browser.</p>`;
  }
  S.$("quiz").addEventListener("input", quiz);
  document.querySelectorAll("[data-preset]").forEach((b) => b.addEventListener("click", () => {
    const v = PRESETS[b.dataset.preset];
    S.$("quiz").querySelectorAll("input").forEach((x, i) => { x.value = v[i]; });
    quiz();
  }));

  S.shareButton(S.$("share"));
  const draw = () => { cards(); profile(); years(); theat(); gmodes(); groups(); smap(); quiz(); };
  draw();
  S.onResize(() => { profile(); years(); smap(); });
})();
