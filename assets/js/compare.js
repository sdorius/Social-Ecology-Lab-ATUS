/* Compare your day: the weekday or Saturday a student painted on My day, set against
   people like them or any group (hours, timing, typicality). Reads the diary kept in
   this browser by My day; nothing leaves the browser. */
(async () => {
  "use strict";
  const S = window.SEL, M = window.MYDAY, CAT = M.CAT, half = M.half;
  let B, R, RC, RCS;
  try { [B, R, RC, RCS] = await Promise.all([S.base(), S.csv("rhythm"), S.csv("rcell"), S.csv("rcell_slots")]); } catch (e) { S.fail(e); return; }
  const P = S.PROFILES;
  const st = M.load();
  const save = () => M.save(st);
  const nfill = (w) => st[w].filter((v) => v).length / 2;
  const sleepOnly = (w) => st[w].every((k) => k === 0 || k === 1);
  /* no diary yet: send the student to My day */
  if (!M.saved() || (sleepOnly("wk") && sleepOnly("sat"))) {
    S.$("nodiary").hidden = false;
    S.$("cmpwrap").hidden = true;
    return;
  }

  /* summary of who you said you are */
  const m = st.me, bits = [m.age ? `age ${S.esc(m.age)}` : null, ...M.ME.map((q) => (st.me[q.k] ? q.opts[st.me[q.k]] : null))].filter(Boolean);
  S.$("youare").innerHTML = `<b>Your diary:</b> weekday ${S.fmt(nfill("wk"), 1)} of 24 hours filled, Saturday ${S.fmt(nfill("sat"), 1)}. About you: ${bits.length ? bits.join(", ") : "nothing given (people like you will be everyone)"}. <a href="mine.html">Edit my day</a>.`;

  const CS = {};
  RCS.forEach((r) => { (CS[r.c] = CS[r.c] || [])[r.s] = r; });
  const IDX = {};
  R.forEach((r) => { ((IDX[`${r.dim}:${r.g}`] = IDX[`${r.dim}:${r.g}`] || []))[r.s] = r; });
  const AGES = [[15, 17], [18, 20], [21, 24], [25, 29], [30, 34], [35, 44], [45, 54], [55, 64], [65, 74], [75, 200]];
  const band = (age) => { const a = Number(age); return a >= 15 ? AGES.findIndex(([lo, hi]) => a >= lo && a <= hi) + 1 : 0; };
  function cells(f) {
    const cs = RC.filter((c) => (!f.a || c.a === f.a) && (!f.x || c.x === f.x) && (!f.r || c.r === f.r) && (!f.u || c.u === f.u) && (!f.d || c.d === f.d));
    const n = cs.reduce((t, c) => t + c.n, 0), sw = cs.reduce((t, c) => t + c.sw, 0);
    const rows = Array.from({ length: 96 }, (_, s) => { const o = { s }; S.ACTS.forEach((a) => { o[`sh${a.k}`] = sw ? cs.reduce((t, c) => t + c.sw * ((CS[c.c] || [])[s] ? CS[c.c][s][`sh${a.k}`] : 0), 0) / sw : 0; }); return o; });
    return { n, rows };
  }
  /* people like you: same traits; drop race, then age, then school, if too few diaries */
  function likeYou(d) {
    const f = { a: band(m.age), x: m.sex, r: m.race, u: m.school, d };
    const tries = [f, { ...f, r: 0 }, { ...f, r: 0, a: 0 }, { ...f, r: 0, a: 0, u: 0 }];
    for (const t of tries) { const g = cells(t); if (g.n >= 100) return { ...g, f: t, relaxed: t !== f }; }
    return { ...cells({ d }), f: { d }, relaxed: true };
  }
  const fname = (f) => {
    const parts = [];
    if (f.r) parts.push(M.ME[1].opts[f.r].replace(", non-Hispanic", ""));
    parts.push(f.x === 1 ? "men" : f.x === 2 ? "women" : "people");
    if (f.a) parts.push(`aged ${AGES[f.a - 1][0]}${AGES[f.a - 1][1] > 100 ? "+" : `-${AGES[f.a - 1][1]}`}`);
    if (f.u) parts.push(["", "in high school", "in college or university", "not enrolled in school"][f.u]);
    return parts.join(" ").replace(/^./, (c) => c.toUpperCase());
  };
  const list = [{ group: "Matched to you", items: [{ v: "like", label: "People like you (same type of day)" }, { v: "all", label: "Everyone (same type of day)" }] }];
  list.push({ group: "One trait (same type of day)", items: [
    { v: "x:1", label: "Men" }, { v: "x:2", label: "Women" },
    ...AGES.map(([lo, hi], i) => ({ v: `a:${i + 1}`, label: `Aged ${lo}${hi > 100 ? "+" : `-${hi}`}` })),
    ...[1, 2, 3, 4, 5].map((r) => ({ v: `r:${r}`, label: M.ME[1].opts[r] })),
    { v: "u:1", label: "In high school" }, { v: "u:2", label: "In college or university" }, { v: "u:3", label: "Not enrolled in school" },
  ] });
  ["inc", "inc3", "reg", "educ", "emp", "kid"].filter((d) => B.D[d]).forEach((d) => list.push({ group: `${B.D[d].label} (all days of the week)`, items: B.D[d].groups.map((g) => ({ v: `R:${d}:${g.g}`, label: g.label })) }));
  list.push({ group: "A kind of day (all days of the week)", items: P.map((p) => ({ v: `R:lpa:${p.k}`, label: `${p.k}. ${p.name}` })) });
  /* a saved comparison that no longer exists (options change between versions) falls back to people like you */
  if (!list.some((gr) => gr.items.some((i) => i.v === st.cmp))) st.cmp = "like";
  S.options(S.$("cmp"), list, st.cmp);
  S.$("cmp").addEventListener("change", () => { st.cmp = S.$("cmp").value; save(); results(); });
  S.seg(S.$("cday"), [{ v: "wk", label: "My weekday" }, { v: "sat", label: "My Saturday" }], st.cday, (v) => { st.cday = v; save(); results(); });
  function group(d) {
    const v = st.cmp;
    if (v === "like") { const g = likeYou(d); return { ...g, label: `People like you: ${fname(g.f)}`, note: g.relaxed ? "Too few diaries matched every trait you gave, so some were dropped (shown in the label)." : "" }; }
    if (v === "all") return { ...cells({ d }), label: "Everyone aged 15+" };
    if (v.startsWith("R:")) { const [, dim, g] = v.split(":"), rows = IDX[`${dim}:${g}`]; const o = S.$("cmp").selectedOptions[0]; return { rows, n: null, label: o ? o.textContent : v, note: "This group's diaries cover all days of the week, not only your type of day." }; }
    const [k, g] = v.split(":"), f = { d }; f[k] = Number(g);
    return { ...cells(f), label: S.$("cmp").selectedOptions[0].textContent };
  }
  const catShare = (row, k) => CAT[k].acts.reduce((t, a) => t + (row[`sh${a}`] || 0), 0);

  function results() {
    const w = st.cday, day = st[w], d = w === "wk" ? 1 : 2, g = group(d), dayname = w === "wk" ? "weekday" : "Saturday";
    const filled = day.filter((v) => v).length;
    S.$("cmpn").innerHTML = `Comparing your <b>${dayname}</b> with <b>${S.esc(g.label)}</b>${d === 1 ? " on weekdays" : " on weekends and holidays"}${g.n != null ? ` · ${S.int(g.n)} diaries` : ""}. ${g.note || ""}`;
    if (g.n != null && g.n < 30) { S.$("typical").innerHTML = "Too few diaries in this group to compare. Pick a broader group."; return; }
    const mine = M.hrsOf(st, w), theirs = CAT.map((c) => (c ? g.rows.reduce((t, r) => t + catShare(r, c.k), 0) * 0.25 / 100 : 0));
    S.bars(S.$("cbars"), CAT.slice(1).map((c) => ({ label: c.label, v: mine[c.k], ref: theirs[c.k], color: c.c, text: `${S.fmt(mine[c.k], 1)} h`, tip: `${c.label}: you ${S.fmt(mine[c.k], 1)} h, them ${S.fmt(theirs[c.k], 1)} h (${mine[c.k] >= theirs[c.k] ? "+" : "−"}${S.fmt(Math.abs(mine[c.k] - theirs[c.k]), 1)} h)` })), { lab: 175, rh: 23, title: "Your hours and theirs" });
    /* timing: your strip aligned above their chronogram */
    const el = S.$("mystrip"), W = Math.max(el.clientWidth || 500, 240), L = 40, Rm = 10, x = (s) => L + (W - L - Rm) * s / 96;
    let s = `<svg width="${W}" height="34" role="img" aria-label="Your day"><text x="${L - 5}" y="21" font-size="11" text-anchor="end" style="font-weight:700">You</text>`;
    day.forEach((k, i) => { const c = CAT[k]; s += `<rect x="${x(2 * i)}" y="6" width="${x(2) - x(0) + 0.3}" height="22" fill="${c ? c.c : "#f1f3f5"}" data-tip="${S.esc(`${half(i)}-${half(i + 1)}: ${c ? c.label : "not filled in"}`)}"/>`; });
    el.innerHTML = `${s}</svg>`;
    S.tempogram(S.$("ctempo"), g.rows, { h: 210, smooth: 2, title: g.label });
    S.$("ckey").innerHTML = S.ACTS.map((a) => `<span><i style="background:${a.c}"></i>${a.label}</span>`).join("");
    if (!filled) { S.$("typical").innerHTML = `Your ${dayname} is empty. <a href="mine.html">Fill it in on My day</a>.`; S.$("odd").innerHTML = ""; return; }
    /* typicality: share of the group doing what you were doing, at each filled half hour */
    const sc = day.map((k, i) => (k ? (catShare(g.rows[2 * i], k) + catShare(g.rows[2 * i + 1], k)) / 2 : null));
    const avg = sc.filter((v) => v != null).reduce((t, v) => t + v, 0) / filled;
    S.$("typical").innerHTML = `<b>How typical is your ${dayname}?</b> At an average moment of your day, <b>${S.fmt(avg, 0)}%</b> of this group were doing the same kind of thing as you. ${avg >= 55 ? "That is a fairly typical day for this group." : avg >= 40 ? "Your day overlaps with theirs for much of the time, with some differences." : "Your day looks quite different from theirs."}`;
    /* the most unusual stretches: merge neighboring half hours with the same activity */
    const runs = [];
    day.forEach((k, i) => { if (!k) return; const r = runs[runs.length - 1]; if (r && r.k === k && r.end === i) { r.end = i + 1; r.v.push(sc[i]); } else runs.push({ k, start: i, end: i + 1, v: [sc[i]] }); });
    const odd = runs.map((r) => ({ ...r, m: r.v.reduce((t, v) => t + v, 0) / r.v.length })).sort((a, b) => a.m - b.m).slice(0, 3);
    S.$("odd").innerHTML = `<h3>Your least typical stretches</h3><ul class="prose">${odd.map((r) => {
      const mid = Math.floor((r.start + r.end) / 2) * 2, row = g.rows[mid], top = S.ACTS.map((a) => ({ a, v: row[`sh${a.k}`] })).sort((p, q) => q.v - p.v)[0];
      return `<li><b>${half(r.start)}-${half(r.end)}</b>, ${S.esc(CAT[r.k].label.toLowerCase())}: only ${S.fmt(r.m, 0)}% of the group were doing this; the most common activity then was ${S.esc(S.lc(top.a.label))} (${S.fmt(top.v, 0)}%).</li>`;
    }).join("")}</ul>`;
    /* links onward, with your traits filled in */
    const ab = band(m.age), page = ab ? (ab <= 3 ? 1 : ab <= 8 ? 2 : 3) : 0;
    const pa = [ab || 1, ab || 10, m.sex, m.race, m.school, d].join(".");
    S.$("golinks").innerHTML = `<a class="btn" href="rhythm.html?a=day:${d}&b=all:1&pa=${pa}&t=24">People like you in Daily rhythm</a><a class="btn" href="persona.html?a=${m.race}.${m.sex}.0.${m.reg}.${page}">People like you in the Persona builder</a><a class="btn" href="days.html">The nine kinds of days</a>`;
  }

  S.$("cap").innerHTML = S.caption("Your entries are compared with weighted ATUS diaries pooled over 2003-2025. Matched groups use diaries from the same type of day (weekdays, or weekends and holidays, for your Saturday). 'Same kind of thing' compares your category with the group's activity at the middle of each 15-minute period.");
  results();
  S.onResize(results);
})();
