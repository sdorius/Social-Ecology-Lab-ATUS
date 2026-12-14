/* Trends: any measure by year, split by one group dimension. */
(async () => {
  "use strict";
  const S = window.SEL;
  let B, T;
  try { [B, T] = await Promise.all([S.base(), S.trends()]); } catch (e) { S.fail(e); return; }
  const DIMS = Object.values(B.D).filter((d) => !["state", "div"].includes(d.dim));
  const st = {
    m: B.M[S.param("m")] ? S.param("m") : "sleep",
    mode: S.MODES[S.param("mode")] ? S.param("mode") : "mean",
    dim: B.D[S.param("dim")] && !["state", "div"].includes(S.param("dim")) ? S.param("dim") : "sex",
    view: S.param("view") === "chg" ? "chg" : "lvl",
    gs: S.param("g") ? S.param("g").split(".").map(Number) : null,
    withAll: S.param("all") === "1",
  };
  S.measureOptions(S.$("m"), B.measures, st.m);
  S.options(S.$("mode"), Object.entries(S.MODES).map(([v, o]) => ({ v, label: o.label })), st.mode);
  S.options(S.$("dim"), DIMS.map((d) => ({ v: d.dim, label: d.dim === "all" ? "Nobody (everyone together)" : d.label })), st.dim);
  S.seg(S.$("view"), [{ v: "lvl", label: "Level" }, { v: "chg", label: "Change since 2003" }], st.view, (v) => { st.view = v; draw(); });
  S.shareButton(S.$("share"));
  let shown = [];

  function groupBoxes() {
    const d = B.D[st.dim];
    const all = d.groups.map((g) => g.g);
    if (!st.gs || !st.gs.every((g) => all.includes(g))) st.gs = all.slice(0, 8);
    S.$("groups").innerHTML = d.dim === "all" ? "" : `<span class="cap">Show:</span>${d.groups.map((g, i) => `<label><input type="checkbox" value="${g.g}" ${st.gs.includes(g.g) ? "checked" : ""}><span class="chip"><i style="background:${S.SERIES[i % S.SERIES.length]}"></i>${S.esc(g.label)}</span></label>`).join("")}<label><input type="checkbox" id="withall" ${st.withAll ? "checked" : ""}> <span class="chip"><i style="background:#8a939a"></i>Everyone</span></label>`;
  }
  S.$("groups").addEventListener("change", (e) => {
    if (e.target.id === "withall") st.withAll = e.target.checked;
    else st.gs = [...S.$("groups").querySelectorAll("input[value]:checked")].map((x) => Number(x.value));
    draw();
  });

  function series() {
    const md = S.MODES[st.mode], d = B.D[st.dim], out = [];
    const make = (did, g, name, color, dash) => {
      const cells = ((T[st.m] || {})[did] || {})[g] || {};
      const base = md.get(cells[2003]), bse = md.se(cells[2003]);
      const pts = S.YEARS.map((y) => {
        const r = cells[y], v = md.get(r), se = md.se(r);
        const chg = st.view === "chg";
        if (v == null || (chg && base == null)) return { x: y, y: null };
        const shift = chg ? base : 0;
        /* change since 2003: the interval includes 2003's own sampling error; none at 2003, where the change is 0 by definition */
        const hw = se == null ? null : chg ? (y === 2003 || bse == null ? null : 1.96 * Math.sqrt(se ** 2 + bse ** 2)) : 1.96 * se;
        return { x: y, y: v - shift, lo: hw != null ? v - shift - hw : null, hi: hw != null ? v - shift + hw : null,
          tip: `${S.valText(v, md.unit)}${se != null ? ` ± ${S.fmt(1.96 * se, md.unit === "%" ? 1 : 1)}` : ""}${S.isTech() ? `, n = ${S.int(r.n)}` : ""}`, n: r.n, v, se };
      });
      out.push({ name, color, pts, dash, did, g });
    };
    if (d.dim === "all") make(1, 1, "Everyone", S.NAVY);
    else {
      d.groups.forEach((g, i) => { if (st.gs.includes(g.g)) make(d.did, g.g, g.label, S.SERIES[i % S.SERIES.length]); });
      if (st.withAll) make(1, 1, "Everyone", "#8a939a", true);
    }
    return out;
  }

  function draw() {
    const md = S.MODES[st.mode], meas = B.M[st.m], d = B.D[st.dim];
    shown = series();
    S.$("title").textContent = `${meas.label}: ${S.lc(md.label)}${d.dim === "all" ? "" : `, by ${d.label.toLowerCase()}`}${st.view === "chg" ? " (change since 2003)" : ""}`;
    S.$("key").innerHTML = shown.map((s) => `<span><i style="background:${s.color}"></i>${S.esc(s.name)}</span>`).join("");
    const ylab = st.view === "chg" ? `Change since 2003 (${md.unit === "%" ? "points" : "minutes"})` : md.unit === "%" ? "Percent" : "Minutes per day";
    S.lineChart(S.$("chart"), shown, { ylab, breakAt: 2020, zero: st.view === "lvl" && st.mode !== "doers", title: S.$("title").textContent });
    /* plain-language summary of the change */
    const lines = shown.map((s) => {
      const a = s.pts.find((p) => p.x === 2003), b = s.pts.find((p) => p.x === 2025);
      if (!a || !b || a.v == null || b.v == null) return null;
      const dd = b.v - a.v, se = a.se != null ? Math.sqrt(a.se ** 2 + b.se ** 2) : null;
      const sig = se != null ? (Math.abs(dd) > 1.96 * se ? "a change larger than chance alone would produce" : "a change within the range of chance") : "";
      const u = md.unit === "%" ? " percentage points" : " minutes";
      return `<li><b>${S.esc(s.name)}</b>: ${S.valText(a.v, md.unit)} in 2003, ${S.valText(b.v, md.unit)} in 2025 (${dd >= 0 ? "+" : ""}${S.fmt(dd, md.unit === "%" ? 1 : 0)}${u}${sig ? `; ${sig}` : ""}).</li>`;
    }).filter(Boolean);
    S.$("say").innerHTML = `<b>What the lines say.</b><ul style="margin:4px 0 0;padding-left:20px">${lines.join("")}</ul><p class="cap" style="margin-top:6px">Look for: the overall direction, the gap between groups, whether the gap is closing, and whether 2020 broke the pattern.</p>`;
    S.$("cap").innerHTML = S.caption(`${S.esc(meas.label)}: ${S.esc(meas.def)} ${md.unit === "%" ? "Percent of people who did the activity at all on the diary day." : st.mode === "doers" ? "Minutes per day among people who did the activity that day." : "Average over everyone, including people who did not do it that day."} Bands are 95% confidence intervals. 2020 is shaded: no diaries were collected from mid-March to early May 2020. ${d.dim === "educ" ? "Education is shown for people aged 25 and older. " : ""}${d.dim === "inc" ? "Income quarters are formed within each year from CPS family income brackets, so they stay comparable over time. " : ""}${meas.domain === "Who you are with" ? "Who-with time excludes sleep, grooming and other personal activities, and time at work. " : ""}`);
    /* table */
    const cols = shown.map((s) => s.name);
    S.$("table").innerHTML = `<table class="t"><tr><th>Year</th>${cols.map((c) => `<th class="n">${S.esc(c)}</th>`).join("")}</tr>${S.YEARS.map((y) => `<tr><td>${y}</td>${shown.map((s) => { const p = s.pts.find((q) => q.x === y); return `<td class="n">${p && p.v != null ? `${S.fmt(p.v, 1)}${p.se != null ? ` <span class="tech cap">(${S.fmt(p.se, 2)})</span>` : ""}` : ""}</td>`; }).join("")}</tr>`).join("")}</table>`;
    S.setParams({ m: st.m, mode: st.mode, dim: st.dim, view: st.view === "chg" ? "chg" : null, g: d.dim === "all" ? null : st.gs.join("."), all: st.withAll && d.dim !== "all" ? 1 : null });
  }
  S.$("dl").addEventListener("click", () => S.download(`atus_${st.m}_${st.mode}_${st.dim}.csv`,
    shown.flatMap((s) => s.pts.filter((p) => p.v != null).map((p) => ({ measure: st.m, mode: st.mode, group: s.name, year: p.x, value: Math.round(p.v * 10) / 10, se: p.se, n: p.n })))));
  ["m", "mode", "dim"].forEach((id) => S.$(id).addEventListener("change", () => {
    st[id] = S.$(id).value;
    if (id === "dim") { st.gs = null; groupBoxes(); }
    draw();
  }));
  document.addEventListener("sel-view", draw);
  groupBoxes();
  draw();
  S.onResize(draw);
})();
