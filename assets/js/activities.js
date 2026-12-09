/* Activities: drill-down through the lexicon, and Well-Being Module feelings by activity. */
(async () => {
  "use strict";
  const S = window.SEL;
  let LX, FE;
  try { [LX, FE] = await Promise.all([S.csv("lexicon"), S.csv("feelings")]); } catch (e) { S.fail(e); return; }
  const PER = { 0: "2003-2025", 1: "2003-2019", 2: "2021-2025" }, SEX = { 0: "Everyone", 1: "Men", 2: "Women" };
  const st = { per: Number(S.param("per")) || 0, sex: Number(S.param("sex")) || 0, path: S.param("c") ? S.param("c").split(".").map(Number) : [], sort: "mean" };
  S.options(S.$("per"), Object.entries(PER).map(([v, l]) => ({ v, label: l })), st.per);
  S.options(S.$("sex"), Object.entries(SEX).map(([v, l]) => ({ v, label: l })), st.sex);
  const key = (lev, code, per, sex) => `${lev}|${code}|${per}|${sex}`;
  const IDX = {};
  LX.forEach((r) => { IDX[key(r.lev, r.code, r.per, r.sex)] = r; });
  const codes = {};
  LX.forEach((r) => { (codes[r.lev] = codes[r.lev] || new Set()).add(r.code); });
  const parent = (lev, code) => (lev === 1 ? null : Math.floor(code / 100));
  const pad = (lev, code) => String(code).padStart(lev * 2, "0");
  const rowOf = (lev, code, per = st.per, sex = st.sex) => IDX[key(lev, code, per, sex)];
  const nice = (s) => (s || "").replace(/^\w/, (c) => c.toUpperCase());

  function drawLex() {
    const lev = st.path.length + 1, par = st.path[st.path.length - 1];
    const kids = [...(codes[lev] || [])].filter((c) => lev === 1 || parent(lev, c) === par).map((c) => rowOf(lev, c)).filter((r) => r && (r.mean >= 0.005 || r.pt >= 0.05));
    kids.sort((a, b) => (st.sort === "code" ? a.code - b.code : b[st.sort] - a[st.sort]));
    const crumbs = [`<a href="#" data-path="">All activities</a>`];
    st.path.forEach((c, i) => { const r = rowOf(i + 1, c); crumbs.push(`<a href="#" data-path="${st.path.slice(0, i + 1).join(".")}">${S.esc(nice(r ? r.label : c))}</a>`); });
    S.$("crumbs").innerHTML = crumbs.join(" › ");
    const head = par != null ? rowOf(lev - 1, par) : null;
    S.$("ltitle").textContent = head ? `${nice(head.label)}: ${S.hm(head.mean)} a day, ${S.fmt(head.pt)}% of people` : "The 18 broad categories";
    const pref = st.sort === "pt" ? "pt" : "mean";
    S.bars(S.$("lex"), kids.map((r) => ({
      label: `${nice(r.label)}`.slice(0, 44), v: r[pref], color: lev < 3 ? S.NAVY : "#4f6a8a",
      text: pref === "pt" ? `${S.fmt(r.pt)}%` : r.mean < 10 ? `${S.fmt(r.mean, 1)} min` : S.hm(r.mean),
      tip: `${pad(lev, r.code)} ${nice(r.label)}\n${S.hm(r.mean)} per day on average (${S.fmt(r.mean, 2)} min)\n${S.fmt(r.pt)}% did it\n${r.pt > 0 ? `${S.hm(r.mean / (r.pt / 100))} among those who did it` : ""}${lev < 3 ? "\nClick to see what it includes" : ""}`,
    })), { lab: 300, rh: 24, title: "Activities" });
    /* make bars clickable */
    [...S.$("lex").querySelectorAll("g")].forEach((g, i) => { if (lev < 3 && kids[i]) { g.style.cursor = "pointer"; g.dataset.code = kids[i].code; } else if (kids[i]) { g.style.cursor = "pointer"; g.dataset.leaf = kids[i].code; } });
    S.$("lcap").innerHTML = S.caption(`${pref === "pt" ? "Percent of people who did the activity at least once on the diary day." : "Average minutes per day over everyone, including people who did not do it."} ${PER[st.per]}, ${SEX[st.sex].toLowerCase()} aged 15+. Very rare codes (under 0.05% of people) are hidden. Some codes exist only in some years, as BLS revised the lexicon.`, "BLS ATUS 2003-2025 activity file and coding lexicon; Social Ecology Lab calculations.");
    detail(lev === 1 ? null : { lev: lev - 1, code: par });
    S.setParams({ per: st.per || null, sex: st.sex || null, c: st.path.length ? st.path.join(".") : null });
  }
  function detail(sel) {
    if (!sel) { S.$("detail").innerHTML = `<p class="cap">Click a category to see what it contains, how it changed after 2020, and how men and women differ.</p>`; return; }
    const r = rowOf(sel.lev, sel.code);
    if (!r) { S.$("detail").innerHTML = ""; return; }
    const cmp = (per, sex) => rowOf(sel.lev, sel.code, per, sex);
    const a = cmp(1, st.sex), b = cmp(2, st.sex), m = cmp(st.per, 1), w = cmp(st.per, 2);
    S.$("detail").innerHTML = `<h2>${pad(sel.lev, sel.code)} ${S.esc(nice(r.label))}</h2>
      <div class="tiles">
        <div class="tile"><b>${S.hm(r.mean)}</b><small>average per day (${PER[st.per]})</small></div>
        <div class="tile"><b>${S.fmt(r.pt)}%</b><small>of people do it on a given day</small></div>
        <div class="tile"><b>${r.pt > 0 ? S.hm(r.mean / (r.pt / 100)) : "n/a"}</b><small>among those who do it</small></div>
        <div class="tile"><b>${a && b ? `${b.mean - a.mean >= 0 ? "+" : "−"}${S.fmt(Math.abs(b.mean - a.mean), 1)}` : "n/a"}</b><small>minutes: 2021-25 vs 2003-19</small></div>
      </div>
      <p class="cap">Men: ${m ? `${S.hm(m.mean)}, ${S.fmt(m.pt)}% doing` : "n/a"} · Women: ${w ? `${S.hm(w.mean)}, ${S.fmt(w.pt)}% doing` : "n/a"} · <span class="tech">${S.int(r.n)} diaries with this activity</span></p>`;
  }
  S.$("lex").addEventListener("click", (e) => {
    const g = e.target.closest("g[data-code]");
    if (g) { st.path.push(Number(g.dataset.code)); drawLex(); return; }
    const l = e.target.closest("g[data-leaf]");
    if (l) detail({ lev: 3, code: Number(l.dataset.leaf) });
  });
  S.$("crumbs").addEventListener("click", (e) => { const a = e.target.closest("a[data-path]"); if (!a) return; e.preventDefault(); st.path = a.dataset.path ? a.dataset.path.split(".").map(Number) : []; drawLex(); });
  ["per", "sex", "sort"].forEach((id) => S.$(id).addEventListener("change", () => { st[id] = id === "sort" ? S.$(id).value : Number(S.$(id).value); drawLex(); }));
  /* search: jump to the deepest match */
  S.$("q").addEventListener("change", () => {
    const q = S.$("q").value.trim().toLowerCase();
    if (!q) return;
    const hit = LX.filter((r) => r.per === 0 && r.sex === 0 && (r.label || "").toLowerCase().includes(q)).sort((a, b) => b.mean - a.mean)[0];
    if (!hit) { S.$("ltitle").textContent = `No activity matches "${q}".`; return; }
    if (hit.lev === 1) st.path = [hit.code];
    else if (hit.lev === 2) st.path = [Math.floor(hit.code / 100), hit.code];
    else st.path = [Math.floor(hit.code / 10000), Math.floor(hit.code / 100)];
    drawLex();
    if (hit.lev === 3) detail({ lev: 3, code: hit.code });
  });

  /* ---- feelings ---- */
  const FEEL = { happy: "Happy", meaning: "Meaningful", tired: "Tired", stress: "Stressed", sad: "Sad", pain: "In pain" };
  const WAVE = { 0: "All module years (2010-13, 2021)", 1: "2010, 2012, 2013", 2: "2021" };
  const fs = { f: S.param("feel") && FEEL[S.param("feel")] ? S.param("feel") : "happy", w: 0, lev: 1 };
  S.options(S.$("feel"), Object.entries(FEEL).map(([v, l]) => ({ v, label: l })), fs.f);
  S.options(S.$("wave"), Object.entries(WAVE).map(([v, l]) => ({ v, label: l })), fs.w);
  function drawFeel() {
    const all = FE.find((r) => r.lev === 0 && r.wave === fs.w);
    const rows = FE.filter((r) => r.lev === fs.lev && r.wave === fs.w && r[`est_${fs.f}`] != null).sort((a, b) => b[`est_${fs.f}`] - a[`est_${fs.f}`]);
    S.$("ftitle").textContent = `${FEEL[fs.f]}: average rating (0-6), ${WAVE[fs.w]}`;
    S.dots(S.$("feelrank"), rows.map((r) => ({ label: nice(r.label).slice(0, 40), v: r[`est_${fs.f}`], lo: r[`est_${fs.f}`] - 1.96 * r[`se_${fs.f}`], hi: r[`est_${fs.f}`] + 1.96 * r[`se_${fs.f}`], d: 2,
      tip: `${nice(r.label)}\n${FEEL[fs.f]}: ${S.fmt(r[`est_${fs.f}`], 2)} (95% CI ${S.fmt(r[`est_${fs.f}`] - 1.96 * r[`se_${fs.f}`], 2)}-${S.fmt(r[`est_${fs.f}`] + 1.96 * r[`se_${fs.f}`], 2)})\n${S.int(r.n)} rated episodes`, color: S.NAVY })), { lab: 230, ref: all[`est_${fs.f}`], zero: false, d: 2, rh: 22, title: "Feelings by activity" });
    scatter(rows);
    S.$("fcap").innerHTML = S.caption(`Average of the 0-6 ratings over rated activity episodes; the dashed line is the average over all rated activities (${S.fmt(all[`est_${fs.f}`], 2)}). Each respondent rated three randomly chosen activities, so frequent activities have more ratings. Feelings describe the activity episodes, not people's overall well-being, and differences can reflect who does an activity as well as the activity itself.`, "BLS ATUS Well-Being Module 2010, 2012, 2013 and 2021; Social Ecology Lab calculations.");
    S.setParams({ feel: fs.f });
  }
  function scatter(rows) {
    const el = S.$("scatter"), W = Math.max(el.clientWidth || 480, 240), H = 380, L = 44, R = 12, T = 10, Bm = 36;
    const xs = rows.map((r) => r.est_stress), ys = rows.map((r) => r.est_happy);
    const x0 = Math.floor(Math.min(...xs) * 2) / 2, x1 = Math.ceil(Math.max(...xs) * 2) / 2, y0 = Math.floor(Math.min(...ys) * 2) / 2, y1 = Math.ceil(Math.max(...ys) * 2) / 2;
    const x = (v) => L + (W - L - R) * (v - x0) / (x1 - x0), y = (v) => T + (H - T - Bm) * (1 - (v - y0) / (y1 - y0));
    const nmax = Math.max(...rows.map((r) => r.n));
    let s = `<svg width="${W}" height="${H}" role="img" aria-label="Happiness against stress by activity">`;
    for (let v = x0; v <= x1 + 1e-9; v += 0.5) s += `<line class="ax" x1="${x(v)}" x2="${x(v)}" y1="${T}" y2="${H - Bm}"/><text class="m" x="${x(v)}" y="${H - Bm + 14}" font-size="10.5" text-anchor="middle">${S.fmt(v, 1)}</text>`;
    for (let v = y0; v <= y1 + 1e-9; v += 0.5) s += `<line class="ax" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="m" x="${L - 5}" y="${y(v) + 4}" font-size="10.5" text-anchor="end">${S.fmt(v, 1)}</text>`;
    s += `<text class="m" x="${(L + W) / 2}" y="${H - 4}" font-size="11" text-anchor="middle">Stressed (average 0-6)</text><text class="m" x="11" y="${H / 2}" font-size="11" text-anchor="middle" transform="rotate(-90 11 ${H / 2})">Happy (average 0-6)</text>`;
    rows.forEach((r) => {
      const rad = 3 + 9 * Math.sqrt(r.n / nmax);
      s += `<circle cx="${x(r.est_stress)}" cy="${y(r.est_happy)}" r="${rad}" fill="${S.NAVY}" fill-opacity=".55" stroke="#fff" data-tip="${S.esc(`${nice(r.label)}\nHappy ${S.fmt(r.est_happy, 2)} · Stressed ${S.fmt(r.est_stress, 2)} · Meaningful ${S.fmt(r.est_meaning, 2)}\n${S.int(r.n)} rated episodes`)}"/>`;
    });
    rows.filter((r) => r.n > nmax * 0.12).forEach((r) => { const cx = x(r.est_stress), lft = cx > L + (W - L - R) * 0.6; s += `<text x="${lft ? cx - 8 : cx + 8}" y="${y(r.est_happy) + 3}" font-size="10.5"${lft ? ' text-anchor="end"' : ""} style="pointer-events:none;paint-order:stroke;stroke:#fff;stroke-width:3px">${S.esc(nice(r.label).slice(0, 22))}</text>`; });
    el.innerHTML = `${s}</svg>`;
  }
  S.$("feel").addEventListener("change", () => { fs.f = S.$("feel").value; drawFeel(); });
  S.$("wave").addEventListener("change", () => { fs.w = Number(S.$("wave").value); drawFeel(); });
  S.$("flev").addEventListener("change", () => { fs.lev = Number(S.$("flev").value); drawFeel(); });
  drawLex();
  drawFeel();
  S.onResize(() => { drawLex(); drawFeel(); });
})();
