/* Compare groups: heat map of groups x activities, and a two-group gap over time. */
(async () => {
  "use strict";
  const S = window.SEL;
  let B, T;
  try { [B, T] = await Promise.all([S.base(), S.trends()]); } catch (e) { S.fail(e); return; }
  const DIMS = Object.values(B.D).filter((d) => !["all", "state", "div"].includes(d.dim));
  const DOMS = [...new Set(B.measures.map((m) => m.domain))];
  const cell = (k, did, g, t) => ((((T[k] || {})[did] || {})[g]) || {})[t];
  /* "all:1" or "<dim>:<group>" naming a real group; anything else falls back to the default */
  const okGroup = (v) => { const [dm, g] = String(v || "").split(":"); return v === "all:1" || (!!B.D[dm] && dm !== "all" && B.D[dm].groups.some((x) => x.g === Number(g))); };
  const st = {
    dim: B.D[S.param("dim")] ? S.param("dim") : "age",
    dom: DOMS.includes(S.param("dom")) ? S.param("dom") : "Spotlight activity",
    t: S.PERIODS[S.param("t")] || S.YEARS.includes(Number(S.param("t"))) ? S.param("t") : "9000",
    mode: S.param("mode") === "pt" ? "pt" : "mean",
    a: okGroup(S.param("a")) ? S.param("a") : "sex:1", b: okGroup(S.param("b")) ? S.param("b") : "sex:2", gm: B.M[S.param("gm")] ? S.param("gm") : "foodprep",
  };
  S.options(S.$("dim"), DIMS.map((d) => ({ v: d.dim, label: d.label })), st.dim);
  S.options(S.$("dom"), DOMS.map((d) => ({ v: d, label: d })), st.dom);
  S.options(S.$("t"), [{ group: "Periods", items: Object.entries(S.PERIODS).map(([v, l]) => ({ v, label: l })) }, { group: "Single years", items: S.YEARS.slice().reverse().map((y) => ({ v: y, label: y })) }], st.t);
  S.options(S.$("mode"), [{ v: "mean", label: "Minutes per day (difference from everyone)" }, { v: "pt", label: "Percent doing it (difference from everyone)" }], st.mode);
  const groupList = DIMS.filter((d) => d.dim !== "state").map((d) => ({ group: d.label, items: d.groups.map((g) => ({ v: `${d.dim}:${g.g}`, label: g.label })) }));
  groupList.unshift({ group: "Everyone", items: [{ v: "all:1", label: "Everyone" }] });
  S.options(S.$("ga"), groupList, st.a);
  S.options(S.$("gb"), groupList, st.b);
  S.measureOptions(S.$("gm"), B.measures, st.gm);
  S.shareButton(S.$("share"));

  function heat() {
    const d = B.D[st.dim], t = Number(st.t), meas = B.measures.filter((m) => m.domain === st.dom);
    const get = (r) => (r ? (st.mode === "pt" ? r.pt : r.mean) : null), gse = (r) => (r ? (st.mode === "pt" ? r.pt_se : r.se) : null);
    const diffs = [];
    d.groups.forEach((g) => meas.forEach((m) => { const a = get(cell(m.key, d.did, g.g, t)), e = get(cell(m.key, 1, 1, t)); if (a != null && e != null) diffs.push(Math.abs(a - e)); }));
    const mx = Math.max(...diffs, 1);
    const unit = st.mode === "pt" ? " pts" : " min";
    let h = `<table class="heat"><tr><th class="r"></th>${meas.map((m) => `<th class="c" title="${S.esc(m.def)}">${S.esc(m.label)}</th>`).join("")}</tr>`;
    h += `<tr><td class="r"><b>Everyone (value)</b></td>${meas.map((m) => { const e = get(cell(m.key, 1, 1, t)); return `<td style="background:#f5f7f9"><b>${e == null ? "" : S.fmt(e, 0)}</b></td>`; }).join("")}</tr>`;
    d.groups.forEach((g) => {
      h += `<tr><td class="r">${S.esc(g.label)}</td>`;
      meas.forEach((m) => {
        const r = cell(m.key, d.did, g.g, t), e = cell(m.key, 1, 1, t), a = get(r), ev = get(e);
        if (a == null || ev == null) { h += "<td></td>"; return; }
        const df = a - ev, se = gse(r), weak = se != null && Math.abs(df) < 1.96 * se;
        const bg = S.divColor(df, mx), fg = Math.abs(df) / mx > 0.6 ? "#fff" : "#24313b";
        const tip = `${g.label}, ${m.label}\n${st.mode === "pt" ? `${S.fmt(a)}% did it (everyone ${S.fmt(ev)}%)` : `${S.hm(a)} per day (everyone ${S.hm(ev)})`}\nDifference: ${df >= 0 ? "+" : ""}${S.fmt(df, 1)}${unit}${weak ? " (within the range of chance)" : ""}\n${S.int(r.n)} diaries`;
        h += `<td style="background:${bg};color:${fg};${weak ? "opacity:.55;" : ""}cursor:pointer" data-tip="${S.esc(tip)}" data-pick="${d.dim}:${g.g}|${m.key}">${df >= 0 ? "+" : "−"}${S.fmt(Math.abs(df), 0)}</td>`;
      });
      h += "</tr>";
    });
    S.$("heat").innerHTML = `${h}</table>`;
    S.$("htitle").textContent = `${({ "BLS major category": "BLS major categories", "Spotlight activity": "Spotlight activities", "Who you are with": "Time with others" })[st.dom] || st.dom} by ${d.label.toLowerCase()}, ${S.PERIODS[t] || t}`;
    S.$("htitle").insertAdjacentHTML("beforeend", ` <span class="unit">${st.mode === "pt" ? "percentage points above or below everyone" : "minutes per day above or below everyone"}</span>`);
    S.$("hkey").innerHTML = `<span><i style="background:${S.DIVERGE[0]}"></i>Less than everyone</span><span><i style="background:${S.DIVERGE[3]};border:1px solid #ddd"></i>About average</span><span><i style="background:${S.DIVERGE[6]}"></i>More than everyone</span><span>Faded: within the range of chance</span>`;
    S.$("hcap").innerHTML = S.caption(`Numbers are ${st.mode === "pt" ? "percentage-point" : "minute"} differences from everyone aged 15+ in the same period; the first row gives everyone's value. ${d.dim === "educ" ? "Education rows cover ages 25+, but are compared with everyone aged 15+." : ""} Who-with measures exclude sleep, grooming and work time.`);
  }
  S.$("heat").addEventListener("click", (e) => {
    const c = e.target.closest("[data-pick]");
    if (!c) return;
    const [grp, key] = c.dataset.pick.split("|");
    st.a = grp; st.gm = key;
    st.b = "all:1";
    S.$("ga").value = st.a; S.$("gb").value = st.b; S.$("gm").value = st.gm;
    gap();
    S.$("gl").scrollIntoView({ behavior: "smooth", block: "center" });
  });

  const label = (v) => { const [dm, g] = v.split(":"); return dm === "all" ? "Everyone" : B.D[dm].groups.find((x) => x.g === Number(g)).label; };
  function gap() {
    const parse = (v) => { const [dm, g] = v.split(":"); return { did: B.D[dm].did, g: Number(g) }; };
    const A = parse(st.a), Bq = parse(st.b), m = st.gm, md = S.MODES.mean;
    const la = label(st.a), lb = label(st.b);
    const mk = (q, name, color) => ({ name, color, pts: S.YEARS.map((y) => { const r = cell(m, q.did, q.g, y); return r ? { x: y, y: r.mean, lo: r.mean - 1.96 * r.se, hi: r.mean + 1.96 * r.se, tip: S.valText(r.mean, "min") } : { x: y, y: null }; }) });
    S.$("gkey").innerHTML = `<span><i style="background:${S.NAVY}"></i>A: ${S.esc(la)}</span><span><i style="background:${S.GOLD}"></i>B: ${S.esc(lb)}</span>`;
    S.lineChart(S.$("gl"), [mk(A, `A: ${la}`, S.NAVY), mk(Bq, `B: ${lb}`, S.GOLD)], { ylab: "Minutes per day", breakAt: 2020, h: 280 });
    const dif = S.YEARS.map((y) => {
      const a = cell(m, A.did, A.g, y), b = cell(m, Bq.did, Bq.g, y);
      if (!a || !b) return { x: y, y: null };
      const d = a.mean - b.mean, se = Math.sqrt(a.se ** 2 + b.se ** 2);
      return { x: y, y: d, lo: d - 1.96 * se, hi: d + 1.96 * se, tip: `${d >= 0 ? "+" : ""}${S.fmt(d, 1)} min (95% CI ${S.fmt(d - 1.96 * se, 1)} to ${S.fmt(d + 1.96 * se, 1)})`, se };
    });
    S.lineChart(S.$("gd"), [{ name: "A minus B", color: "#9c4a33", pts: dif }], { ylab: "Difference (minutes)", breakAt: 2020, zero: true, h: 280 });
    const f = dif.find((p) => p.x === 2003), l = dif.find((p) => p.x === 2025);
    const meas = S.lc(B.M[m].label);
    if (f && l && f.y != null && l.y != null) {
      const ch = Math.abs(l.y) - Math.abs(f.y), cse = Math.sqrt(f.se ** 2 + l.se ** 2);
      const flip = f.y * l.y < 0;
      const verdict = Math.abs(l.y - f.y) < 1.96 * cse ? "The gap in 2025 is not clearly different from the gap in 2003." : flip ? "The gap has reversed: the group that spent more time in 2003 spent less in 2025, a change larger than chance would explain." : ch < 0 ? "The gap has narrowed by more than chance would explain." : "The gap has widened by more than chance would explain.";
      S.$("gsay").innerHTML = `<b>Reading the gap:</b> in 2003, ${S.esc(la)} spent ${S.fmt(Math.abs(f.y), 0)} minutes ${f.y >= 0 ? "more" : "less"} on ${S.esc(meas)} per day than ${S.esc(lb)}. In 2025 the difference was ${S.fmt(Math.abs(l.y), 0)} minutes ${l.y >= 0 ? "more" : "less"}. ${verdict} <span class="tech">Test of change: (gap 2025 − gap 2003) = ${S.fmt(l.y - f.y, 1)}, SE ${S.fmt(cse, 2)}, treating years as independent samples.</span>`;
    }
    S.$("gcap").innerHTML = S.caption(`Average minutes per day including people who did not do the activity. Intervals are 95% confidence intervals from the replicate weights; the interval for a difference treats the two groups as independent, which is conservative for overlapping groups (for example, women and everyone). ${S.esc(B.M[m].def)}`);
    S.setParams({ dim: st.dim, dom: st.dom, t: st.t, mode: st.mode, a: st.a, b: st.b, gm: st.gm });
  }
  ["dim", "dom", "t", "mode"].forEach((id) => S.$(id).addEventListener("change", () => { st[id] = S.$(id).value; heat(); gap(); }));
  [["ga", "a"], ["gb", "b"], ["gm", "gm"]].forEach(([id, k]) => S.$(id).addEventListener("change", () => { st[k] = S.$(id).value; gap(); }));
  const draw = () => { heat(); gap(); };
  draw();
  S.onResize(draw);
})();
