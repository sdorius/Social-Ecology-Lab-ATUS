/* Overview: headline tiles, the average day in 2003 and 2025, largest changes. */
(async () => {
  "use strict";
  const S = window.SEL;
  let B, T;
  try { [B, T] = await Promise.all([S.base(), S.trends()]); } catch (e) { S.fail(e); return; }
  const cell = (k, t, did = 1, g = 1) => (((T[k] || {})[did] || {})[g] || {})[t];
  const m = (k, t) => (cell(k, t) || {}).mean;
  const n25 = cell("sleep", 2025).n;

  /* tiles: sleep, TV, time alone, work among employed (did 8 = employment, g 1) */
  const workEmp = cell("work", 2025, 8, 1), workEmp03 = cell("work", 2003, 8, 1);
  const tiles = [
    { v: S.hm(m("sleep", 2025)), l: "sleeping, on an average day in 2025", d: `${S.hm(m("sleep", 2003))} in 2003` },
    { v: S.hm(m("tv", 2025)), l: "watching TV", d: `${S.hm(m("tv", 2003))} in 2003` },
    { v: S.hm(m("alone", 2025)), l: "of waking, nonwork time alone", d: `${S.hm(m("alone", 2003))} in 2003` },
    { v: S.hm(workEmp.mean), l: "working, for employed people (all days, incl. weekends)", d: `${S.hm(workEmp03.mean)} in 2003` },
  ];
  S.$("tiles").innerHTML = tiles.map((t) => `<div class="tile"><b>${t.v}</b><small>${t.l}</small><span class="d">${t.d}</span></div>`).join("");

  const draw = () => {
    [2003, 2025].forEach((y) => S.dayBar(S.$(`bar${String(y).slice(2)}`), S.BLS.map((b) => ({ v: m(b.key, y), c: b.c, label: B.M[b.key].label, short: b.short })), { title: `Average day in ${y}`, table: true }));
    S.$("barkey").innerHTML = S.BLS.map((b) => `<span><i style="background:${b.c}"></i>${b.short}</span>`).join("");
    /* largest changes, spotlight and who-with measures */
    const rows = B.measures.filter((x) => x.domain !== "BLS major category").map((x) => {
      const a = cell(x.key, 2003), b = cell(x.key, 2025);
      const d = b.mean - a.mean, se = Math.sqrt(a.se ** 2 + b.se ** 2);
      return { key: x.key, label: x.label, d, lo: d - 1.96 * se, hi: d + 1.96 * se, a: a.mean, b: b.mean };
    }).sort((p, q) => Math.abs(q.d) - Math.abs(p.d)).slice(0, 10).sort((p, q) => q.d - p.d);
    S.dots(S.$("changes"), rows.map((r) => ({
      label: r.label, v: r.d, lo: r.lo, hi: r.hi, color: r.d > 0 ? S.NAVY : "#9c4a33",
      text: `${r.d > 0 ? "+" : ""}${S.fmt(r.d, 0)}`,
      tip: `${r.label}: ${S.fmt(r.a, 0)} min in 2003, ${S.fmt(r.b, 0)} min in 2025 (change ${r.d > 0 ? "+" : ""}${S.fmt(r.d, 1)} min, 95% CI ${S.fmt(r.lo, 1)} to ${S.fmt(r.hi, 1)})`,
    })), { lab: 230, ref: 0, zero: false, d: 0, title: "Change in minutes per day, 2003 to 2025" });
    const up = rows[0], dn = rows[rows.length - 1];
    S.$("story").innerHTML = `<b>One way to read this:</b> since 2003, the average American's day gained about ${S.fmt(up.d, 0)} minutes of ${S.lc(up.label)} and lost about ${S.fmt(-dn.d, 0)} minutes of ${S.lc(dn.label)}. Are these changes the same for every group? Open <a href="trends.html?m=${up.key}&dim=age">Trends</a> and split by age to find out, or try the guided <a href="cases.html">use cases</a>.`;
  };
  draw();
  S.onResize(draw);
  S.$("cap").innerHTML = S.caption(`Civilian noninstitutional population aged 15 and older, all days of the week. Averages include people who did not do the activity that day. Work for employed people averages over all seven days, including days off. Changes are 2025 minus 2003, with 95% confidence intervals from the replicate weights (a change whose interval crosses zero may be chance). 2025 is based on ${S.int(n25)} diaries and 2003 on ${S.int(cell("sleep", 2003).n)}.`);
})();
