/* Daily rhythm: tempograms for two groups, one activity across the day, and a moment slider. */
(async () => {
  "use strict";
  const S = window.SEL;
  let B, R, RC, RCS;
  try { [B, R, RC, RCS] = await Promise.all([S.base(), S.csv("rhythm"), S.csv("rcell"), S.csv("rcell_slots")]); } catch (e) { S.fail(e); return; }
  /* profile builder: fine cells that add up (share = sum of sw x sh / sum of sw) */
  const CS = {};
  RCS.forEach((r) => { (CS[r.c] = CS[r.c] || [])[r.s] = r; });
  const AGES = ["15-17", "18-20", "21-24", "25-29", "30-34", "35-44", "45-54", "55-64", "65-74", "75+"];
  const PF = [
    { k: "x", label: "Sex", opts: ["Any", "Men", "Women"] },
    { k: "r", label: "Race and Hispanic origin", opts: ["Any", "Hispanic", "White, non-Hispanic", "Black, non-Hispanic", "Asian, non-Hispanic", "Other/multiple, non-Hispanic"] },
    { k: "u", label: "School enrollment", opts: ["Any", "In high school", "In college or university", "Not enrolled"] },
    { k: "d", label: "Type of day", opts: ["Any", "Weekdays", "Weekends and holidays"] },
  ];
  const pdef = { a0: 1, a1: 10, x: 0, r: 0, u: 0, d: 0 };
  const pparse = (v) => { const p = String(v || "").split(".").map(Number); return p.length === 6 && p.every((z) => Number.isFinite(z)) ? { a0: p[0], a1: p[1], x: p[2], r: p[3], u: p[4], d: p[5] } : null; };
  const pstr = (f) => [f.a0, f.a1, f.x, f.r, f.u, f.d].join(".");
  function pagg(f) {
    const cells = RC.filter((c) => c.a >= f.a0 && c.a <= f.a1 && (!f.x || c.x === f.x) && (!f.r || c.r === f.r) && (!f.u || c.u === f.u) && (!f.d || c.d === f.d));
    const n = cells.reduce((t, c) => t + c.n, 0), sw = cells.reduce((t, c) => t + c.sw, 0);
    const rows = Array.from({ length: 96 }, (_, s) => {
      const o = { s };
      S.ACTS.forEach((a) => { o[`sh${a.k}`] = sw ? cells.reduce((t, c) => t + c.sw * ((CS[c.c] || [])[s] ? CS[c.c][s][`sh${a.k}`] : 0), 0) / sw : 0; });
      return o;
    });
    return { n, rows };
  }
  function pname(f) {
    const race = f.r ? PF[1].opts[f.r].replace(", non-Hispanic", "") : "";
    const who = f.x === 1 ? "men" : f.x === 2 ? "women" : "people";
    const age = f.a0 === 1 && f.a1 === 10 ? "aged 15+" : f.a1 === 10 ? `aged ${AGES[f.a0 - 1].split("-")[0]}+` : `aged ${AGES[f.a0 - 1].split("-")[0]}-${AGES[f.a1 - 1].split("-")[1] || "+"}`;
    const sch = ["", ", in high school", ", in college or university", ", not enrolled in school"][f.u];
    const day = ["", ", weekdays", ", weekends and holidays"][f.d];
    return `${race ? `${race} ` : ""}${who} ${age}${sch}${day}`.replace(/^./, (m) => m.toUpperCase());
  }
  const IDX = {};
  R.forEach((r) => { ((IDX[`${r.dim}:${r.g}`] = IDX[`${r.dim}:${r.g}`] || []))[r.s] = r; });
  const LAB = { per: { 1: "2003-2019", 2: "2020 (10 months)", 3: "2021-2025" } };
  const list = [{ group: "Everyone", items: [{ v: "all:1", label: "Everyone, 2003-2025" }] }];
  ["sex", "age", "race", "inc", "inc3", "reg", "educ", "emp", "kid", "day"].filter((d) => B.D[d]).forEach((d) => list.push({ group: B.D[d].label, items: B.D[d].groups.map((g) => ({ v: `${d}:${g.g}`, label: g.label })) }));
  list.push({ group: "Period", items: Object.entries(LAB.per).map(([g, l]) => ({ v: `per:${g}`, label: l })) });
  list.push({ group: "Single year", items: S.YEARS.map((y) => ({ v: `year:${y}`, label: String(y) })) });
  list.push({ group: "Kind of day (latent profile)", items: S.PROFILES.map((p) => ({ v: `lpa:${p.k}`, label: `${p.k}. ${p.name}` })) });
  const name = (v) => { for (const gr of list) { const i = gr.items.find((x) => x.v === v); if (i) return gr.group === "Everyone" || gr.group.startsWith("Single") || gr.group === "Period" || gr.group.startsWith("Kind") ? i.label : `${i.label}`; } return v; };
  const st = {
    a: IDX[S.param("a")] ? S.param("a") : "year:2019",
    b: IDX[S.param("b")] ? S.param("b") : "year:2023",
    act: Number(S.param("act")) || 4,
    t: S.param("t") != null ? Number(S.param("t")) : 24,
    sm: S.param("sm") != null ? Number(S.param("sm")) : 2,
    pa: pparse(S.param("pa")), pb: pparse(S.param("pb")),
  };
  S.seg(S.$("smooth"), [{ v: 0, label: "Raw 15-minute steps" }, { v: 2, label: "Smoothed (30-min kernel)" }, { v: 4, label: "Smoother (60-min)" }], st.sm, (v) => { st.sm = Number(v); draw(); });
  /* each side of the moment panel: the group above, or a built profile */
  ["a", "b"].forEach((w) => {
    const key = `p${w}`;
    S.seg(S.$(`src${w}`), [{ v: "grp", label: `Group ${w.toUpperCase()} above` }, { v: "prof", label: "Build a profile" }], st[key] ? "prof" : "grp", (v) => {
      st[key] = v === "prof" ? (st[key] || { ...pdef }) : null;
      builder(w); moment();
    });
  });
  function builder(w) {
    const key = `p${w}`, el = S.$(`pb${w}`), f = st[key];
    el.hidden = !f;
    if (!f) { el.innerHTML = ""; return; }
    el.innerHTML = `<div class="ctl">
      <label>Age from<select data-f="a0">${AGES.map((a, i) => `<option value="${i + 1}"${i + 1 === f.a0 ? " selected" : ""}>${a.split("-")[0].replace("+", "")}</option>`).join("")}</select></label>
      <label>to<select data-f="a1">${AGES.map((a, i) => `<option value="${i + 1}"${i + 1 === f.a1 ? " selected" : ""}>${a.includes("-") ? a.split("-")[1] : "85+"}</option>`).join("")}</select></label>
      ${PF.map((p) => `<label>${p.label}<select data-f="${p.k}">${p.opts.map((o, i) => `<option value="${i}"${i === f[p.k] ? " selected" : ""}>${o}</option>`).join("")}</select></label>`).join("")}</div>`;
    el.onchange = (e) => {
      const s = e.target.closest("[data-f]");
      if (!s) return;
      f[s.dataset.f] = Number(s.value);
      if (f.a0 > f.a1) { if (s.dataset.f === "a0") f.a1 = f.a0; else f.a0 = f.a1; builder(w); }
      moment();
    };
  }
  S.options(S.$("da"), list, st.a);
  S.options(S.$("db"), list, st.b);
  S.options(S.$("act"), S.ACTS.map((a) => ({ v: a.k, label: a.label })), st.act);
  S.$("clock").value = st.t;
  S.shareButton(S.$("share"));
  S.$("key").innerHTML = S.ACTS.map((a) => `<span><i style="background:${a.c}"></i>${a.label}</span>`).join("");
  const slots = Array.from({ length: 96 }, (_, i) => i);
  const ticks = [0, 12, 24, 36, 48, 60, 72, 84, 95];

  function draw() {
    const A = IDX[st.a], Bv = IDX[st.b], k = st.act, act = S.ACTS[k - 1];
    S.tempogram(S.$("ta"), A, { h: 270, smooth: st.sm, title: name(st.a) });
    S.tempogram(S.$("tb"), Bv, { h: 270, smooth: st.sm, title: name(st.b) });
    S.$("lkey").innerHTML = `<span><i style="background:${S.NAVY}"></i>A: ${S.esc(name(st.a))}</span><span><i style="background:${S.GOLD}"></i>B: ${S.esc(name(st.b))}</span>`;
    const line = (rows, nm, c) => ({ name: nm, color: c, pts: slots.map((s) => ({ x: s, y: rows[s] ? rows[s][`sh${k}`] : null, tip: rows[s] ? `${S.fmt(rows[s][`sh${k}`])}%` : "" })) });
    S.lineChart(S.$("line"), [line(A, `A: ${name(st.a)}`, S.NAVY), line(Bv, `B: ${name(st.b)}`, S.GOLD)], { xs: slots, xticks: ticks, xfmt: (s) => S.clock(s * 15), tipfmt: (s) => `${S.clock(s * 15)}-${S.clock(s * 15 + 15)}, share ${act.label.toLowerCase()}`, ylab: `% ${act.label.toLowerCase()}`, h: 260, title: `Share of people ${act.label.toLowerCase()} by time of day` });
    /* peak and total */
    const peak = (rows) => rows.reduce((m, r) => (r[`sh${k}`] > m.v ? { v: r[`sh${k}`], s: r.s } : m), { v: -1, s: 0 });
    const tot = (rows) => rows.reduce((t, r) => t + r[`sh${k}`] * 15 / 100, 0);
    const pa = peak(A), pb = peak(Bv);
    const big = slots.map((s) => ({ s, d: (A[s] ? A[s][`sh${k}`] : 0) - (Bv[s] ? Bv[s][`sh${k}`] : 0) })).sort((p, q) => Math.abs(q.d) - Math.abs(p.d))[0];
    S.$("say").innerHTML = `<b>${S.esc(act.label)}:</b> for A it peaks at ${S.clock(pa.s * 15)} (${S.fmt(pa.v)}% of people), for B at ${S.clock(pb.s * 15)} (${S.fmt(pb.v)}%). Across the whole day that adds up to about ${S.hm(tot(A))} for A and ${S.hm(tot(Bv))} for B. The two groups differ most at ${S.clock(big.s * 15)}, by ${S.fmt(Math.abs(big.d))} percentage points.`;
    moment();
    /* how to read: worked example from group A at 10 a.m. (slot 24 = 10:00, since the diary day starts at 4 a.m.) */
    const a10 = A[24];
    S.howto("hw-rhythm", a10 ? `<p>Each chart runs from <b>4 a.m. on the left</b> to 4 a.m. the next morning on the right. At every moment the colored bands stack up to 100%: how tall a band is shows the <b>share of people</b> doing that activity at that moment, not how long anyone does it.</p>
      <p><b>Example:</b> look straight up from 10 a.m. in chart A (${S.esc(name(st.a))}). The ${S.esc(S.ACTS[3].label)} band covers ${S.fmt(a10.sh4, 0)}% of the height and ${S.esc(S.ACTS[0].label)} ${S.fmt(a10.sh1, 0)}%: at 10 a.m., about ${S.fmt(a10.sh4, 0)} in every 100 people in that group are working and ${S.fmt(a10.sh1, 0)} are still asleep.</p>
      <p>The line chart below follows <b>one</b> activity, so A and B are easy to compare; the slider panel at the bottom lists every activity at one moment.</p>` : "");
    S.setParams({ a: st.a, b: st.b, act: st.act, t: st.t, sm: st.sm === 2 ? null : st.sm });
  }
  /* what each side of the moment panel shows: rows, label, diaries */
  function side(w) {
    const f = st[`p${w}`];
    if (!f) return { rows: IDX[st[w]], label: name(st[w]), n: null };
    const g = pagg(f);
    return { rows: g.rows, label: pname(f), n: g.n, prof: true };
  }
  function moment() {
    const s = st.t;
    S.$("clockv").textContent = `${S.clock(s * 15)}-${S.clock(s * 15 + 15)}`;
    const SD = { a: side("a"), b: side("b") };
    [["a", "ba", "na", "pna", "pta"], ["b", "bb", "nb", "pnb", "ptb"]].forEach(([w, el, nl, nn, pt]) => {
      const me = SD[w], ot = SD[w === "a" ? "b" : "a"];
      S.$(nl).textContent = `${w.toUpperCase()}: ${me.label}`;
      if (me.prof) {
        S.$(nn).innerHTML = me.n < 30 ? `<span class="rel bad">${S.int(me.n)} diaries: too few to show. Widen the age range or set a filter to Any.</span>`
          : `<span class="rel ${me.n < 100 ? "warn" : "ok"}">${S.int(me.n)} diaries${me.n < 100 ? ": few, so read with caution" : ""}</span> <span class="tech">Pooled 2003-2025, final weight; no standard errors for this view.</span>`;
      } else S.$(nn).innerHTML = "";
      if (me.prof && me.n < 30) { S.$(el).innerHTML = ""; S.$(pt).innerHTML = ""; return; }
      const r = me.rows[s], o = ot.rows[s];
      S.bars(S.$(el), S.ACTS.map((a) => ({ label: a.k === 12 ? "Other" : a.label, v: r[`sh${a.k}`], ref: o[`sh${a.k}`], color: a.c, text: `${S.fmt(r[`sh${a.k}`], 0)}%`, tip: `${a.label}: ${S.fmt(r[`sh${a.k}`])}% (other side ${S.fmt(o[`sh${a.k}`])}%)` })).filter((x) => x.v >= 0.5 || x.ref >= 0.5), { lab: 170, rh: 22, title: "Activity at this moment", zoom: false });
      /* a built profile also gets its whole day, with the moment marked */
      if (me.prof) {
        S.tempogram(S.$(pt), me.rows, { h: 170, smooth: st.sm, title: `Whole day: ${me.label}` });
        const svg = S.$(pt).querySelector("svg"), W = Number(svg.getAttribute("width")), xx = 40 + (W - 50) * (s + 0.5) / 96;
        svg.insertAdjacentHTML("beforeend", `<line x1="${xx}" x2="${xx}" y1="8" y2="140" stroke="#c8102e" stroke-width="2"/><text x="${xx}" y="7" font-size="10" text-anchor="middle" style="fill:#c8102e;font-weight:700">${S.clock(s * 15)}</text>`);
      } else S.$(pt).innerHTML = "";
    });
    S.setParams({ t: st.t, pa: st.pa ? pstr(st.pa) : null, pb: st.pb ? pstr(st.pb) : null });
  }
  builder("a"); builder("b");
  S.$("da").addEventListener("change", () => { st.a = S.$("da").value; draw(); });
  S.$("db").addEventListener("change", () => { st.b = S.$("db").value; draw(); });
  S.$("act").addEventListener("change", () => { st.act = Number(S.$("act").value); draw(); });
  S.$("clock").addEventListener("input", () => { st.t = Number(S.$("clock").value); moment(); });
  draw();
  S.onResize(draw);
  S.$("cap").innerHTML = S.caption("Share of people (aged 15+) doing each activity at the middle of each 15-minute period, from 4:00 a.m. on the diary day to 4:00 a.m. the next day; all days of the week unless a type of day is chosen. Groups other than single years and periods pool all diaries 2003-2025. Kinds of days weight each diary by its probability of belonging to that profile. Gold ticks in the bottom charts mark the other side. Built profiles add up fine cells (10 age bands × sex × race and Hispanic origin × school enrollment × type of day), pooled 2003-2025; profiles under 30 diaries are not shown. Smoothing uses a Gaussian kernel across neighboring quarter hours; the moment bars show the raw 15-minute shares.");
})();
