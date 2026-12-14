/* States: tile map, ranked intervals and a state profile. */
(async () => {
  "use strict";
  const S = window.SEL;
  let B, T;
  try { [B, T] = await Promise.all([S.base(), S.trends()]); } catch (e) { S.fail(e); return; }
  const did = B.D.state.did;
  const cell = (k, g, t) => ((((T[k] || {})[g === 0 ? 1 : did] || {})[g === 0 ? 1 : g]) || {})[t];
  const st = {
    m: B.M[S.param("m")] ? S.param("m") : "sleep",
    mode: S.param("mode") === "pt" ? "pt" : "mean",
    t: S.PERIODS[S.param("t")] || S.param("t") === "chg" ? S.param("t") : "9000",
    s: S.STATES[Number(S.param("s"))] ? Number(S.param("s")) : 19,
  };
  S.measureOptions(S.$("m"), B.measures, st.m);
  S.options(S.$("mode"), [{ v: "mean", label: "Minutes per day" }, { v: "pt", label: "Percent doing it" }], st.mode);
  S.options(S.$("t"), [...Object.entries(S.PERIODS).map(([v, l]) => ({ v, label: l })), { v: "chg", label: "Change: 2021-2025 minus 2003-2019" }], st.t);
  S.options(S.$("state"), Object.values(S.STATES).sort((a, b) => a.name.localeCompare(b.name)).map((s) => ({ v: s.fips, label: s.name })), st.s);
  S.shareButton(S.$("share"));
  const val = (r) => (r ? (st.mode === "pt" ? r.pt : r.mean) : null), vse = (r) => (r ? (st.mode === "pt" ? r.pt_se : r.se) : null);
  const unit = () => (st.mode === "pt" ? "%" : " min");

  function est(fips) {
    if (st.t === "chg") {
      const a = cell(st.m, fips, 9001), b = cell(st.m, fips, 9002);
      if (!a || !b) return null;
      return { v: val(b) - val(a), se: Math.sqrt(vse(a) ** 2 + vse(b) ** 2), n: a.n + b.n };
    }
    const r = cell(st.m, fips, Number(st.t));
    return r ? { v: val(r), se: vse(r), n: r.n } : null;
  }
  function draw() {
    const meas = B.M[st.m], chg = st.t === "chg";
    const vals = {}, E = {};
    Object.keys(S.STATES).forEach((f) => { const e = est(Number(f)); E[f] = e; vals[f] = e ? e.v : null; });
    const nat = chg ? val(cell(st.m, 0, 9002)) - val(cell(st.m, 0, 9001)) : val(cell(st.m, 0, Number(st.t)));
    const tip = (f) => { const e = E[f]; return e ? `${S.STATES[f].name}: ${chg && e.v > 0 ? "+" : ""}${S.fmt(e.v)}${unit()} (95% CI ${S.fmt(e.v - 1.96 * e.se)} to ${S.fmt(e.v + 1.96 * e.se)})\nUnited States: ${S.fmt(nat)}${unit()}\n${S.int(e.n)} diaries` : S.STATES[f].name; };
    S.tileMap(S.$("map"), vals, { diverge: chg, sel: st.s, tip, d: 0, title: meas.label, clickable: true });
    S.$("mtitle").textContent = `${meas.label}: ${st.mode === "pt" ? "percent doing it" : "minutes per day"}, ${chg ? "change after 2020" : S.PERIODS[st.t]}`;
    S.$("runit").textContent = chg ? (st.mode === "pt" ? "change, percentage points" : "change, minutes per day") : (st.mode === "pt" ? "% doing it" : "minutes per day");
    S.$("mcap").innerHTML = chg ? "Rust: more time after 2020; blue: less. Colors are centered on zero, not on the national change." : "Darker blue: more time. Six equal-width color classes from the lowest to the highest state.";
    const rows = Object.keys(S.STATES).map((f) => ({ f: Number(f), e: E[f] })).filter((x) => x.e).sort((a, b) => b.e.v - a.e.v);
    S.dots(S.$("rank"), rows.map((x) => {
      const lo = x.e.v - 1.96 * x.e.se, hi = x.e.v + 1.96 * x.e.se, diff = lo > nat || hi < nat;
      return { id: x.f, label: S.STATES[x.f].name, v: x.e.v, lo, hi, sel: x.f === st.s, bold: x.f === st.s, color: diff ? (x.e.v > nat ? "#9c4a33" : "#2d6187") : "#8d979e", tip: tip(x.f), text: `${chg && x.e.v > 0 ? "+" : ""}${S.fmt(x.e.v, chg ? 1 : 0)}` };
    }), { lab: 150, ref: nat, zero: false, rh: 20, title: "States ranked" });
    /* how to read: worked example from the highest and lowest states */
    if (rows.length > 1) {
      const hi = rows[0], lo = rows[rows.length - 1], u = st.mode === "pt" ? " percentage points" : " minutes";
      const ov = (a, b) => a.e.v - 1.96 * a.e.se <= b.e.v + 1.96 * b.e.se && b.e.v - 1.96 * b.e.se <= a.e.v + 1.96 * a.e.se;
      const near = rows.slice(1, 6).filter((x) => ov(hi, x)).length;
      S.howto("hw-map", chg
        ? `<p>Each square is a state, placed roughly where it sits on a map of the U.S. The color shows the <b>change</b> from 2003-2019 to 2021-2025: <b>rust</b> squares spent more time after 2020, <b>blue</b> squares less, and pale squares changed little.</p>
          <p><b>Example:</b> ${S.esc(S.STATES[hi.f].name)} changed most upward (${hi.e.v > 0 ? "+" : ""}${S.fmt(hi.e.v)}${unit()}) and ${S.esc(S.STATES[lo.f].name)} most downward (${S.fmt(lo.e.v)}${unit()}). Many state changes are within their margin of error; check the interval lines in the ranking before calling a change real.</p>`
        : `<p>Each square is a state, placed roughly where it sits on a map of the U.S. <b>Darker blue means ${st.mode === "pt" ? "a higher percent of people doing it on a given day" : "more minutes per day"}</b>. The six shades split the range from the lowest to the highest state into equal steps, so two neighboring shades can be only a few${u} apart.</p>
          <p><b>Example:</b> ${S.esc(S.STATES[hi.f].name)} is highest (${S.fmt(hi.e.v, 0)}${unit()}) and ${S.esc(S.STATES[lo.f].name)} lowest (${S.fmt(lo.e.v, 0)}${unit()}), a gap of ${S.fmt(hi.e.v - lo.e.v, 0)}${u}. But ${near === 5 ? "all five" : near === 0 ? "none" : `${near}`} of the next five states ${near === 1 ? "has a 95% interval that overlaps" : "have 95% intervals that overlap"} ${S.esc(S.STATES[hi.f].name)}'s, so the survey cannot tell them apart. Use the ranking beside the map: where two states' lines overlap, treat them as about the same.</p>`);
      /* key takeaway: the spread between states against a typical margin of error */
      const moe = rows.map((x) => 1.96 * x.e.se).sort((a, b) => a - b)[Math.floor(rows.length / 2)], dg = chg ? 1 : 0;
      const nsig = rows.filter((x) => (chg ? Math.abs(x.e.v) : Math.abs(x.e.v - nat)) > 1.96 * x.e.se).length;
      const sg = (v) => `${chg && v > 0 ? "+" : ""}${S.fmt(v, dg)}`;
      const medN = rows.map((x) => x.e.n).sort((a, b) => a - b)[Math.floor(rows.length / 2)], small = [hi, lo].filter((x) => x.e.n < medN), listS = small.map((x) => `${S.esc(S.STATES[x.f].name)} (${S.int(x.e.n)} diaries)`).join(" and ");
      const gap = hi.e.v - lo.e.v, n = rows.length, few = nsig <= n / 2 ? "Only " : "";
      S.takeaway("tk-map", chg
        ? `Nationally, ${S.esc(meas.label.toLowerCase())} changed by ${sg(nat)}${unit()} after 2020. State changes range from ${sg(lo.e.v)} to ${sg(hi.e.v)}${unit()}, and a typical state's margin of error is about ±${S.fmt(moe, dg)}${u}. ${few}${nsig} of ${n} states have a change whose interval excludes zero; for the other ${n - nsig}, the change could be zero, so do not read much into their place in the ranking.`
        : gap > 4 * moe
          ? `The highest and lowest states differ by ${S.fmt(gap, 0)}${u}, far more than a typical state's margin of error (about ±${S.fmt(moe, 0)}${u}), so the two ends of the ranking really differ. But ${nsig} of ${n} states are clearly different from the national ${S.fmt(nat, 0)}${unit()} (colored dots); the rest, mostly in the middle, could match the nation, and their order is largely chance.${small.length ? ` ${listS} ${small.length > 1 ? "rest" : "rests"} on fewer diaries than most states, so ${small.length > 1 ? "their" : "its"} exact value is less certain.` : ""}`
          : `The highest and lowest states differ by ${S.fmt(gap, 0)}${u}, which sounds like a lot, but a typical state's margin of error is about ±${S.fmt(moe, 0)}${u}. ${few}${nsig} of ${n} states are clearly different from the national ${S.fmt(nat, 0)}${unit()} (colored dots in the ranking); the rest could match the nation.${small.length ? ` ${listS} ${small.length > 1 ? "rest" : "rests"} on fewer diaries than most states, which makes extreme values more likely by chance.` : ""}`);
    } else S.takeaway("tk-map", "");
    profile();
    S.$("cap").innerHTML = S.caption(`Pooled diaries in each period, all days of the week, people aged 15+. The dashed line in the ranking is the national value; colored dots have intervals that exclude it (rust above, blue below), which is a screen, not a formal test. With 51 states, two or three will look different by chance alone for any activity. ${S.esc(meas.def)}`);
    S.setParams({ m: st.m, mode: st.mode, t: st.t, s: st.s });
  }
  function profile() {
    const f = st.s, t = st.t === "chg" ? 9000 : Number(st.t), period = S.PERIODS[t];
    S.$("ptitle").textContent = `${S.STATES[f].name}, ${period}: every activity against the United States`;
    let h = `<table class="t"><tr><th>Activity</th><th class="n">${S.esc(S.STATES[f].name)}</th><th class="n">95% interval</th><th class="n">United States</th><th>Against the U.S.</th><th class="n">Rank of 51</th><th class="n tech">n</th></tr>`;
    let dom = "";
    B.measures.forEach((m) => {
      if (m.domain !== dom) { dom = m.domain; h += `<tr class="dom"><td colspan="7">${S.esc(dom)}</td></tr>`; }
      const r = cell(m.key, f, t), u = cell(m.key, 0, t);
      if (!r || !u) return;
      const v = val(r), se = vse(r), uv = val(u), lo = v - 1.96 * se, hi = v + 1.96 * se;
      const cmp = lo > uv ? "Higher" : hi < uv ? "Lower" : "Similar";
      const all = Object.keys(S.STATES).map((x) => val(cell(m.key, Number(x), t))).filter((x) => x != null);
      const rank = 1 + all.filter((x) => x > v).length;
      h += `<tr${m.key === st.m ? ' class="sel"' : ""}><td>${S.esc(m.label)}</td><td class="n"${cmp !== "Similar" ? ' style="font-weight:700"' : ""}>${S.fmt(v)}</td><td class="n">${S.fmt(lo)} to ${S.fmt(hi)}</td><td class="n">${S.fmt(uv)}</td><td>${cmp}</td><td class="n">${rank}</td><td class="n tech">${S.int(r.n)}</td></tr>`;
    });
    S.$("profile").innerHTML = `${h}</table><p class="cap">Values are ${st.mode === "pt" ? "percent doing the activity" : "minutes per day"}. Rank 1 is the highest value, whether or not more time is better.</p>`;
  }
  S.$("rank").addEventListener("click", (e) => { const g = e.target.closest("[data-id]"); if (g) { st.s = Number(g.dataset.id); S.$("state").value = st.s; draw(); } });
  S.$("map").addEventListener("click", (e) => { const g = e.target.closest("[data-fips]"); if (g) { st.s = Number(g.dataset.fips); S.$("state").value = st.s; draw(); } });
  S.$("map").addEventListener("keydown", (e) => { const g = e.target.closest("[data-fips]"); if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); st.s = Number(g.dataset.fips); S.$("state").value = st.s; draw(); } });
  ["m", "mode", "t"].forEach((id) => S.$(id).addEventListener("change", () => { st[id] = S.$(id).value; draw(); }));
  S.$("state").addEventListener("change", () => { st.s = Number(S.$("state").value); draw(); });
  draw();
  S.onResize(draw);
})();
