/* Well-being: one page-wide measure drives activities, company, place, hour,
   a two-profile builder, groups over time, the nine kinds of days and states.
   Data: wb_est.csv, wb_chg.csv, wb_kind.csv, wb_cells.csv (code/15e_dashboard_wellbeing.do). */
(async () => {
  "use strict";
  const S = window.SEL;
  let E, C, K, CELLS;
  try { [E, C, K, CELLS] = await Promise.all([S.csv("wb_est"), S.csv("wb_chg"), S.csv("wb_kind"), S.csv("wb_cells")]); } catch (e) { S.fail(e); return; }
  const SRC = "BLS American Time Use Survey Well-Being Module, 2010, 2012, 2013 and 2021; Social Ecology Lab calculations.";
  const BETTER = "#2d6187", WORSE = "#9c4a33", SAME = "#8d979e";

  /* ---------- measures ---------- */
  const MEAS = [
    { key: "happy", src: "pd", dom: "Feelings during the day's activities", label: "Happy", noun: "happiness", unit: "", d: 2, up: true, adj: true,
      q: "How happy did you feel during this time? (0 = not at all, 6 = very)", scale: "Average rating, 0 to 6",
      plain: "How happy people felt while doing three activities picked at random from their diary day." },
    { key: "meaning", src: "pd", dom: "Feelings during the day's activities", label: "Meaningful", noun: "meaning", unit: "", d: 2, up: true, adj: true,
      q: "How meaningful did you consider what you were doing? (0 = not at all, 6 = very)", scale: "Average rating, 0 to 6",
      plain: "How meaningful people felt their activities were: a sense of purpose rather than pleasure." },
    { key: "stress", src: "pd", dom: "Feelings during the day's activities", label: "Stressed", noun: "stress", unit: "", d: 2, up: false, adj: true,
      q: "How stressed did you feel during this time? (0 = not at all, 6 = very)", scale: "Average rating, 0 to 6",
      plain: "How stressed people felt during their activities. The survey has no separate anxiety question; stress is the closest measure of worry and tension." },
    { key: "sad", src: "pd", dom: "Feelings during the day's activities", label: "Sad", noun: "sadness", unit: "", d: 2, up: false,
      q: "How sad did you feel during this time? (0 = not at all, 6 = very)", scale: "Average rating, 0 to 6",
      plain: "How sad people felt during their activities. Most minutes are rated 0, so averages are low." },
    { key: "tired", src: "pd", dom: "Feelings during the day's activities", label: "Tired", noun: "tiredness", unit: "", d: 2, up: false,
      q: "How tired did you feel during this time? (0 = not at all, 6 = very)", scale: "Average rating, 0 to 6",
      plain: "How tired people felt during their activities." },
    { key: "pain", src: "pd", dom: "Feelings during the day's activities", label: "In pain", noun: "pain", unit: "", d: 2, up: false,
      q: "How much pain did you feel during this time, if any? (0 = no pain, 6 = a lot)", scale: "Average rating, 0 to 6",
      plain: "How much physical pain people felt during their activities." },
    { key: "uidx", src: "pd", dom: "Feelings during the day's activities", label: "Unpleasant time (U-index)", noun: "unpleasant time", unit: "%", d: 1, up: false,
      q: "Derived: the strongest of sad, stressed and in pain is rated above happy.", scale: "Percent of rated activities",
      plain: "The share of activities in which the strongest bad feeling (sadness, stress or pain) outweighed happiness. A simple way to count unpleasant moments." },
    { key: "cantril", src: "rs", dom: "Life as a whole", label: "Life ladder (0-10)", noun: "life evaluation", unit: "", d: 2, up: true, adj: true, from2012: true,
      q: "Imagine a ladder with steps from 0 at the bottom (worst possible life for you) to 10 at the top (best possible life). On which step do you stand at present?", scale: "Average step, 0 to 10",
      plain: "How people rate their life as a whole, on a ladder from the worst (0) to the best (10) possible life. Asked in 2012, 2013 and 2021." },
    { key: "thrive", src: "rs", dom: "Life as a whole", label: "Thriving (ladder 9-10)", noun: "thriving", unit: "%", d: 1, up: true, from2012: true,
      q: "Life ladder at step 9 or 10.", scale: "Percent of people",
      plain: "The share of people who put themselves near the top of the life ladder (step 9 or 10)." },
    { key: "suffer", src: "rs", dom: "Life as a whole", label: "Struggling (ladder 0-4)", noun: "struggling", unit: "%", d: 1, up: false, from2012: true,
      q: "Life ladder at step 4 or below.", scale: "Percent of people",
      plain: "The share of people who put themselves in the lower half of the life ladder (step 4 or below)." },
    { key: "rested", src: "rs", dom: "Life as a whole", label: "Woke up rested", noun: "feeling rested", unit: "%", d: 1, up: true,
      q: "When you woke up yesterday, how well-rested did you feel? (very, somewhat, a little, not at all)", scale: "Percent very or somewhat rested",
      plain: "The share of people who woke up on their diary day feeling very or somewhat rested." },
    { key: "fairpoor", src: "rs", dom: "Life as a whole", label: "Health fair or poor", noun: "fair or poor health", unit: "%", d: 1, up: false,
      q: "Would you say your health in general is excellent, very good, good, fair or poor?", scale: "Percent fair or poor",
      plain: "The share of people who rate their own health as fair or poor." },
  ];
  const M = {}; MEAS.forEach((m) => { M[m.key] = m; });
  const isLife = (m) => m.src === "rs";

  /* ---------- lookups ---------- */
  const IDX = {};
  E.forEach((r) => { IDX[`${r.src}|${r.gvar}|${r.level}|${r.outcome}`] = r; });
  const est = (src, g, l, o) => IDX[`${src}|${g}|${l}|${o}`] || null;
  const CHG = {};
  C.forEach((r) => { CHG[`${r.src}|${r.gvar}|${r.level}|${r.outcome}`] = r; });
  const labs = (src, g) => { const o = new Map(); E.forEach((r) => { if (r.src === src && r.gvar === g && !o.has(r.level)) o.set(r.level, String(r.levlab)); }); return o; };
  const clean = (s) => String(s).replace(/ \(formerly North Central\)/, "").replace(/^Hh child <18$/, "Child under 18 at home").replace(/^No hh child <18$/, "No child under 18 at home");

  const st = {
    m: M[S.param("m")] ? S.param("m") : "happy",
    aper: ["all", "1", "2", "chg"].includes(S.param("aper")) ? S.param("aper") : "all",
    gdim: S.param("gdim") === "agegrp" ? "age8" : S.param("gdim") || "age8",
    gper: ["all", "1", "2", "chg"].includes(S.param("gper")) ? S.param("gper") : "all",
    adj: S.param("adj") === "1" ? "1" : "0",
    pa: S.param("pa") || "x1", pb: S.param("pb") || "x2",
  };
  /* tabs; an older link with gdim, gper or profiles opens Groups, one with adj opens States */
  const TABS = ["acts", "context", "groups", "kinds", "states"];
  st.tab = TABS.includes(S.param("tab")) ? S.param("tab") : S.param("gdim") || S.param("gper") || S.param("pa") ? "groups" : S.param("adj") ? "states" : "acts";

  /* ---------- formatting ---------- */
  const m = () => M[st.m];
  const f = (v, mm = m()) => (v == null ? "n/a" : `${S.fmt(v, mm.d)}${mm.unit}`);
  const fs = (v, mm = m()) => (v == null ? "n/a" : `${v > 0 ? "+" : v < 0 ? "−" : ""}${S.fmt(Math.abs(v), mm.d)}${mm.unit === "%" ? " points" : ""}`);
  const nat = () => est(m().src, "all", 1, st.m);
  /* unit shown after every chart title, so students always know what the numbers are */
  const unitText = (chg, mm = m()) => (chg ? (mm.unit === "%" ? "change, percentage points" : `change in ${mm.key === "cantril" ? "ladder steps" : "rating points"}`) : S.lc(mm.scale));
  const ttl = (id, chg, text) => { S.$(id).innerHTML = `${S.esc(text)} <span class="unit">${S.esc(unitText(chg))}</span>`; };
  /* better / worse than a reference, with interval screen */
  const judge = (v, se, ref, mm = m()) => {
    if (v == null || se == null) return SAME;
    const lo = v - 1.96 * se, hi = v + 1.96 * se;
    if (lo <= ref && hi >= ref) return SAME;
    return (v > ref) === mm.up ? BETTER : WORSE;
  };
  const dot = (label, r, ref, extra = {}) => (r ? { label, v: r.est, lo: r.est - 1.96 * r.se, hi: r.est + 1.96 * r.se, color: ref == null ? S.NAVY : judge(r.est, r.se, ref), text: f(r.est),
    tip: `${label}: ${f(r.est)} (95% interval ${f(r.est - 1.96 * r.se)} to ${f(r.est + 1.96 * r.se)})${r.n ? `\n${S.int(r.n)} ${m().src === "rs" ? "people" : "rated activities"}` : ""}`, ...extra } : { label, v: null });
  const chgDot = (label, r) => (r ? { label, v: r.est, lo: r.est - 1.96 * r.se, hi: r.est + 1.96 * r.se, color: judge(r.est, r.se, 0), text: fs(r.est),
    tip: `${label}: ${fs(r.est)} from 2010-13 to 2021 (95% interval ${fs(r.est - 1.96 * r.se)} to ${fs(r.est + 1.96 * r.se)})` } : { label, v: null });
  const colorNote = (ref) => `Blue dots are better than ${ref} and rust dots worse (their 95% intervals exclude it); gray dots are not clearly different. ${m().up ? "Higher" : "Lower"} is better for this measure.`;
  const lifeMsg = (what) => `<p class="say">${S.esc(m().label)} is a judgment about life as a whole, asked once per person, so it has no value for ${what}. Pick a feeling (such as happy or stressed) from the menu at the top to fill this chart.</p>`;

  /* ---------- controls ---------- */
  const doms = [...new Set(MEAS.map((x) => x.dom))];
  S.options(S.$("wbm"), doms.map((d) => ({ group: d, items: MEAS.filter((x) => x.dom === d).map((x) => ({ v: x.key, label: x.label })) })), st.m);
  S.$("wbm").addEventListener("change", () => { st.m = S.$("wbm").value; draw(); });
  S.shareButton(S.$("share"));
  const PER = [{ v: "all", label: "All four years" }, { v: "1", label: "2010-13" }, { v: "2", label: "2021" }, { v: "chg", label: "Change" }];
  S.seg(S.$("aper"), PER, st.aper, (v) => { st.aper = v; activities(); save(); });
  S.seg(S.$("gper"), PER, st.gper, (v) => { st.gper = v; groups(); save(); });
  const GD = [["age8", "Age"], ["female", "Sex"], ["raceeth", "Race and Hispanic origin"], ["ed25", "Education (25+)"], ["incband", "Family income (2021 dollars)"], ["inc3", "Family income (low, middle, high)"],
    ["employed", "Employment"], ["married", "Marital status"], ["haskid", "Children at home"], ["metro2", "Metro or not"], ["reg", "Region"]];
  if (!GD.some(([k]) => k === st.gdim)) st.gdim = "age8";
  S.options(S.$("gdim"), GD.map(([v, label]) => ({ v, label })), st.gdim);
  S.$("gdim").addEventListener("change", () => { st.gdim = S.$("gdim").value; groups(); save(); });
  S.seg(S.$("adj"), [{ v: "0", label: "As observed" }, { v: "1", label: "Adjusted" }], st.adj, (v) => { st.adj = v; geo(); save(); });

  /* profile builder menus: x sex, a age, r race, e employment, k children, i income */
  const PD = [
    ["x", "Sex", [[1, "Men"], [2, "Women"]]],
    ["a", "Age", [[1, "15-17"], [2, "18-24"], [3, "25-34"], [4, "35-44"], [5, "45-54"], [6, "55-64"], [7, "65-74"], [8, "75+"]]],
    ["r", "Race and Hispanic origin", [[1, "Hispanic"], [2, "White, non-Hispanic"], [3, "Black, non-Hispanic"], [4, "Asian, non-Hispanic"], [5, "Other or multiple, non-Hispanic"]]],
    ["e", "Employment", [[2, "Employed"], [1, "Not employed"]]],
    ["k", "Children under 18 at home", [[2, "Yes"], [1, "No"]]],
    ["i", "Family income", [[1, "Low (bottom quarter)"], [2, "Middle (middle half)"], [3, "High (top quarter)"], [4, "Not reported"]]],
  ];
  const parseP = (s) => { const o = {}; String(s || "").replace(/([xarekI])(\d)/gi, (_, k, v) => { o[k.toLowerCase()] = Number(v); }); return o; };
  const P = { pa: parseP(st.pa), pb: parseP(st.pb) };
  ["pa", "pb"].forEach((w) => {
    S.$(w).innerHTML = PD.map(([k, lab, opts]) => `<label>${S.esc(lab)}<select data-d="${k}" aria-label="Profile ${w === "pa" ? "A" : "B"}: ${S.esc(lab)}"><option value="">Any</option>${opts.map(([v, l]) => `<option value="${v}"${P[w][k] === v ? " selected" : ""}>${S.esc(l)}</option>`).join("")}</select></label>`).join("");
    S.$(w).addEventListener("change", (e) => { const s = e.target.closest("select"); if (!s) return; if (s.value) P[w][s.dataset.d] = Number(s.value); else delete P[w][s.dataset.d]; profile(); save(); });
  });
  const pstr = (p) => PD.map(([k]) => (p[k] ? `${k}${p[k]}` : "")).join("") || "any";
  const pdesc = (p) => {
    const t = PD.filter(([k]) => p[k]).map(([k, , o]) => {
      const l = o.find(([v]) => v === p[k])[1];
      return k === "k" ? (p[k] === 2 ? "children at home" : "no children at home") : k === "i" ? (p[k] === 4 ? "family income not reported" : `${l.split(" ")[0].toLowerCase()} family income`) : k === "a" ? `aged ${l}` : k === "r" ? l : l.toLowerCase();
    });
    return t.length ? t.join(", ") : "everyone";
  };

  function save() { S.setParams({ m: st.m, aper: st.aper === "all" ? "" : st.aper, gdim: st.gdim === "age8" ? "" : st.gdim, gper: st.gper === "all" ? "" : st.gper, tab: st.tab === "acts" ? "" : st.tab, adj: st.adj === "1" ? "1" : "", pa: pstr(P.pa), pb: pstr(P.pb) }); }

  /* ---------- measure description and glance ---------- */
  function header() {
    const mm = m();
    S.$("mdesc").innerHTML = `<h2 style="margin-top:0">${S.esc(mm.label)}</h2><p>${S.esc(mm.plain)}</p>
      <p class="cap"><b>Question:</b> ${S.esc(mm.q)} <b>Shown as:</b> ${S.esc(mm.scale)}${mm.up ? " (higher is better)" : " (lower is better)"}. <b>Asked of:</b> ${isLife(mm) ? `every Well-Being Module respondent${mm.from2012 ? ", 2012 onward (the ladder was not asked in 2010)" : ""}` : "each respondent, for three randomly chosen diary activities (not sleep, grooming or private activities)"}.</p>`;
    const n = nat(), p1 = est(mm.src, "period", 1, st.m), p2 = est(mm.src, "period", 2, st.m);
    const dv = p1 && p2 ? p2.est - p1.est : null, dse = p1 && p2 ? Math.sqrt(p1.se ** 2 + p2.se ** 2) : null;
    const dcol = judge(dv, dse, 0);
    /* plain-language reading of the national figure */
    const yrs = mm.from2012 ? "2012, 2013 and 2021" : "2010, 2012, 2013 and 2021", early = mm.from2012 ? "2012-13" : "2010-13";
    const lo = n.est - 1.96 * n.se, hi = n.est + 1.96 * n.se;
    let what, outOf = "";
    const PCT = {
      uidx: "of the activities people rated were unpleasant: the strongest bad feeling (sadness, stress or pain) outweighed happiness.",
      thrive: "of people put their life at step 9 or 10 on a 0-10 ladder, near the best possible life.",
      suffer: "of people put their life at step 4 or below on a 0-10 ladder, in the lower half.",
      rested: "of people woke up feeling very or somewhat rested on their diary day.",
      fairpoor: "of people rated their own health as fair or poor rather than good, very good or excellent." };
    if (mm.unit === "%") what = `About ${f(n.est)} ${PCT[mm.key]}`;
    else {
      const max = mm.key === "cantril" ? 10 : 6, r = n.est / max;
      const where = r < 0.15 ? "close to the bottom of the scale" : r < 0.4 ? "below the middle of the scale" : r < 0.6 ? "near the middle of the scale" : r < 0.85 ? "above the middle of the scale" : "near the top of the scale";
      outOf = ` <span class="wbof">out of ${max}</span>`;
      what = mm.key === "cantril"
        ? `On a ladder from 0 (the worst possible life) to 10 (the best), the average American put their life at step ${f(n.est)}, ${where}.`
        : `Asked ${({ happy: "how happy they felt during", meaning: "how meaningful they found", stress: "how stressed they felt during", sad: "how sad they felt during", tired: "how tired they felt during", pain: "how much pain they felt during" })[mm.key]} everyday activities, from 0 (${mm.key === "pain" ? "no pain" : "not at all"}) to 6 (${mm.key === "pain" ? "a lot" : "very"}), people averaged ${f(n.est)}: ${where}.`;
    }
    const moe = `Because this comes from a sample of people, not everyone, it has a margin of error: the 95% interval runs from ${f(lo)} to ${f(hi)}. Intervals built this way capture the true national figure in 95 of 100 samples.`;
    const dir = dv == null ? "" : Math.abs(dv) < 0.5 * 10 ** -mm.d ? "about the same" : (dv > 0 ? "up" : "down");
    const verdict = dcol === SAME
      ? `The change is smaller than the margin of error, so it could be chance: the survey can't tell it apart from no change at all.`
      : `The change is larger than the margin of error, so it is very likely real: ${S.lc(mm.noun)} ${dcol === BETTER ? "moved in the better direction" : "moved in the worse direction"}${mm.up ? "" : ` (for ${S.lc(mm.noun)}, lower is better)`}.`;
    S.$("glance").innerHTML = `
      <div class="stile"><div class="wbk">The typical American</div>
        <p>${what}</p><div class="big">${f(n.est)}${outOf}</div><p class="cap">${moe} Average of ${yrs}.<span class="tech"> 95% CI ${f(lo)} to ${f(hi)} · SE ${S.fmt(n.se, mm.d + 1)} · n = ${S.int(n.n)}</span></p></div>
      <div class="stile"><div class="wbk">2010-13 compared with 2021</div>
        <p>${mm.unit === "%" ? `The share was ${f(p1.est)} in ${early} and ${f(p2.est)} in 2021.` : `The average was ${f(p1.est)} in ${early} and ${f(p2.est)} in 2021.`}</p><div class="big">${f(p1.est)} → ${f(p2.est)}</div><p class="cap">The 2021 survey ran from March to December, about a year into the COVID-19 pandemic; the module was not asked between 2014 and 2020. With eight years between the surveys, a change can't be pinned on the pandemic alone.</p></div>
      <div class="stile" style="--c:${dcol}"><div class="wbk">Did it really change?</div>
        <p>${dir === "about the same" ? "About the same." : `${dir === "up" ? "Up" : "Down"} by ${fs(Math.abs(dv)).replace(/^\+/, "")}${mm.unit === "%" ? "" : " on the scale"}.`} ${verdict}</p><div class="big">${fs(dv)}</div><p class="cap">Each year surveys different people, so small differences between years can happen by chance.<span class="tech"> Difference SE ${S.fmt(dse, mm.d + 1)}; SDR replicate weights.</span></p></div>`;
  }

  /* ---------- insights computed from the estimates ---------- */
  function insights() {
    const mm = m(), out = [], n = nat().est;
    const best = (rows) => rows.slice().sort((a, b) => (mm.up ? b.est - a.est : a.est - b.est));
    if (!isLife(mm)) {
      const a = best([...labs("tb", "acat").keys()].map((l) => ({ l, ...est("tb", "acat", l, st.m) })).filter((r) => r.est != null && r.n >= 300));
      const L = (r) => S.lc(String(labs("tb", "acat").get(r.l)));
      out.push(`<b>Activities:</b> ${mm.noun} is ${mm.up ? "highest" : "lowest"} during ${L(a[0])} (${f(a[0].est)}) and ${L(a[1])} (${f(a[1].est)}), and ${mm.up ? "lowest" : "highest"} during ${L(a[a.length - 1])} (${f(a[a.length - 1].est)}).`);
      const loc = best([...labs("tb", "loc").keys()].map((l) => ({ l, ...est("tb", "loc", l, st.m) })).filter((r) => r.est != null && r.n >= 300));
      out.push(`<b>Places:</b> ${mm.noun} is ${mm.up ? "highest" : "lowest"} at ${S.lc(clean(labs("tb", "loc").get(loc[0].l)))} (${f(loc[0].est)}); at home it is ${f(est("tb", "loc", 1, st.m).est)}.`);
    }
    /* largest gap among groups */
    let top = null;
    GD.forEach(([g, gl]) => {
      const rows = [...labs(mm.src, g).keys()].map((l) => ({ l, ...est(mm.src, g, l, st.m) })).filter((r) => r.est != null);
      if (rows.length < 2) return;
      rows.sort((a, b) => b.est - a.est);
      const gap = rows[0].est - rows[rows.length - 1].est;
      if (!top || gap > top.gap) top = { g, gl, gap, hi: rows[0], lo: rows[rows.length - 1] };
    });
    if (top) {
      const L = (r) => clean(labs(mm.src, top.g).get(r.l));
      out.push(`<b>Groups:</b> the widest gap is by ${top.gl.toLowerCase().replace("hispanic", "Hispanic")}: ${L(top.hi)} ${f(top.hi.est)} against ${L(top.lo)} ${f(top.lo.est)}.`);
    }
    const kr = K.filter((r) => r.outcome === st.m).sort((a, b) => (mm.up ? b.est - a.est : a.est - b.est));
    if (kr.length) {
      const nm = (r) => S.lc(S.PROFILES[r.k - 1].short).replace(/ day$/, "");
      out.push(`<b>Kinds of days:</b> people who had a ${nm(kr[0])} day fare best (${f(kr[0].est)}); a ${nm(kr[kr.length - 1])} day fares worst (${f(kr[kr.length - 1].est)}).`);
    }
    const sr = Object.keys(S.STATES).map((fp) => est(mm.src, "state", Number(fp), st.m)).filter(Boolean);
    const diff = sr.filter((r) => Math.abs(r.est - n) > 1.96 * r.se).length;
    const so = Object.keys(S.STATES).map((fp) => ({ nm: S.STATES[fp].name, r: est(mm.src, "state", Number(fp), st.m) })).filter((x) => x.r).sort((a, b) => (mm.up ? b.r.est - a.r.est : a.r.est - b.r.est));
    out.push(`<b>States:</b> from ${so[0].nm} (${f(so[0].r.est)}) to ${so[so.length - 1].nm} (${f(so[so.length - 1].r.est)}), best to worst. ${diff} of ${sr.length} states have intervals that exclude the national value (${f(n)}); chance alone would give two or three.`);
    S.$("insights").innerHTML = out.map((t) => `<li>${t}</li>`).join("");
  }

  /* ---------- activities ---------- */
  function activities() {
    const mm = m();
    ttl("atitle", st.aper === "chg", `${mm.label}, by activity${st.aper === "chg" ? ": change from 2010-13 to 2021" : st.aper === "all" ? "" : `, ${st.aper === "1" ? "2010-13" : "2021"}`}`);
    if (isLife(mm)) { S.$("acts").innerHTML = lifeMsg("separate activities"); S.$("acap").innerHTML = ""; S.$("aper").hidden = true; S.howto("hw-acts", ""); return; }
    S.$("aper").hidden = false;
    const L = labs("tb", "acat"), all = est("tb", "all", 1, st.m);
    let rows;
    if (st.aper === "chg") rows = [...L.keys()].map((l) => chgDot(L.get(l), CHG[`tb|acat|${l}|${st.m}`]));
    else if (st.aper === "all") rows = [...L.keys()].map((l) => dot(L.get(l), est("tb", "acat", l, st.m), all.est));
    else rows = [...L.keys()].map((l) => dot(L.get(l), est("tb", "ap", l * 10 + Number(st.aper), st.m), all.est));
    rows = rows.filter((r) => r.v != null).sort((a, b) => (mm.up ? b.v - a.v : a.v - b.v));
    TK.acts = { rows, ref: st.aper === "chg" ? 0 : all.est };
    tkDraw("acts");
    S.dots(S.$("acts"), rows, { lab: 220, ref: st.aper === "chg" ? 0 : all.est, zero: st.aper === "chg" || mm.unit === "%", d: mm.d, title: S.$("atitle").textContent });
    /* how to read: worked example from the top row */
    const t0 = rows[0], tl = rows[rows.length - 1], scale = mm.unit === "%" ? "percent of rated activities" : "average rating from 0 (not at all) to 6 (very)";
    S.howto("hw-acts", !t0 ? "" : st.aper === "chg"
      ? `<p>Each row is an activity. The <b>dot</b> is how much ${S.esc(mm.noun)} changed between 2010-13 and 2021 for that activity, and the <b>line through it</b> is its 95% interval, the range the true change very likely falls in. The vertical line marks no change: a row whose line crosses it may not have changed at all.</p>
        <p><b>Example:</b> ${S.esc(t0.label)} changed by ${S.esc(t0.text)} (interval ${fs(t0.lo)} to ${fs(t0.hi)}).</p>`
      : `<p>Each row is an activity, sorted from best to worst for ${S.esc(mm.noun)}. The <b>dot</b> is the ${scale} while people were doing it; the <b>line through the dot</b> is its 95% interval, the range the true value very likely falls in. The <b>dashed line</b> is the average over all rated activities (${f(all.est)}). Blue dots are clearly better than that average, rust dots clearly worse, gray dots not clearly different.</p>
        <p><b>Example:</b> the top row, ${S.esc(t0.label)}, is ${S.esc(t0.text)} (interval ${f(t0.lo)} to ${f(t0.hi)}); the bottom row, ${S.esc(tl.label)}, is ${S.esc(tl.text)}. Hover over or tap any dot for its exact numbers.</p>`);
    S.$("acap").innerHTML = S.caption(`${st.aper === "chg" ? "Each dot is the change in the time-weighted average from 2010-13 to 2021, with its 95% interval; the line marks no change." : `Time-weighted averages: each rated activity stands for a share of the person's ratable time (activity weight × total ratable minutes, WRTELIG), so the value is the average for a minute of that activity. The line marks the average over all rated time (${f(all.est)}). It can differ a little from the figure under At a glance, which counts each person's day once instead of each minute.`} Sorted best to worst. ${colorNote(st.aper === "chg" ? "no change" : "the all-activity average")}`, SRC);
  }

  /* ---------- company, place, hour ---------- */
  const COMP = [["c_alone", "Alone"], ["c_spouse", "Spouse or partner"], ["c_kid", "Own children"], ["c_family", "Other family"], ["c_friend", "Friends"], ["c_cowork", "Coworkers, clients, customers"], ["c_other", "Other people"]];
  function context() {
    const mm = m();
    if (isLife(mm)) {
      S.$("comp").innerHTML = lifeMsg("company"); S.$("place").innerHTML = lifeMsg("places"); S.$("hour").innerHTML = lifeMsg("times of day");
      ["ccap", "lcap", "hcap", "hkey"].forEach((id) => { S.$(id).innerHTML = ""; });
      return;
    }
    const all = est("tb", "all", 1, st.m).est;
    ttl("ctitle", false, `${mm.label}, by who people were with`);
    const crow = COMP.map(([g, l]) => dot(l, est("tb", g, 1, st.m), all));
    TK.context = { rows: crow, ref: all };
    tkDraw("context");
    crow.push(dot("Interacting with someone", est("tb", "inter", 1, st.m), all), dot("Not interacting", est("tb", "inter", 2, st.m), all));
    S.dots(S.$("comp"), crow.filter((r) => r.v != null).sort((a, b) => (mm.up ? b.v - a.v : a.v - b.v)), { lab: 200, ref: all, zero: mm.unit === "%", d: mm.d, title: S.$("ctitle").textContent });
    S.$("ccap").innerHTML = S.caption(`Time-weighted averages for activities done with each kind of person (anyone present, so an activity can count in several rows). Interaction is the respondent's own report. The line is the all-activity average. ${colorNote("that average")}`, SRC);
    ttl("ltitle", false, `${mm.label}, by place`);
    const L = labs("tb", "loc");
    S.dots(S.$("place"), [...L.keys()].map((l) => dot(clean(L.get(l)), est("tb", "loc", l, st.m), all)).filter((r) => r.v != null).sort((a, b) => (mm.up ? b.v - a.v : a.v - b.v)), { lab: 200, ref: all, zero: mm.unit === "%", d: mm.d, title: S.$("ltitle").textContent });
    S.$("lcap").innerHTML = S.caption(`Time-weighted averages by where the activity took place; travel is grouped by mode. ${colorNote("the all-activity average")}`, SRC);
    ttl("htitle", false, `${mm.label}, by time of day`);
    const ser = [[0, "Weekdays", S.NAVY], [1, "Weekends and holidays", S.GOLD]].map(([w, name, color]) => ({ name, color, pts: Array.from({ length: 24 }, (_, i) => (i + 4) % 24).map((h, i) => {
      const r = est("tb", "hw", h * 10 + w, st.m);
      return r && r.n >= 40 ? { x: i, y: r.est, lo: r.est - 1.96 * r.se, hi: r.est + 1.96 * r.se, tip: `${f(r.est)} (±${S.fmt(1.96 * r.se, mm.d)})` } : { x: i, y: null };
    }) }));
    S.$("hkey").innerHTML = ser.map((s) => `<span><i style="background:${s.color}"></i>${s.name}</span>`).join("");
    const hl = (i) => S.clock(i * 60).replace(":00", "");
    S.lineChart(S.$("hour"), ser, { xs: Array.from({ length: 24 }, (_, i) => i), xticks: [0, 3, 6, 9, 12, 15, 18, 21], xfmt: hl, xname: "Hour", d: mm.d, tipfmt: (i) => `${hl(i)} to ${hl(i + 1)}`, zero: mm.unit === "%", zoom: false, title: S.$("htitle").textContent });
    S.$("hcap").innerHTML = S.caption(`Time-weighted averages by the clock hour at the middle of each rated activity, 4 a.m. to 4 a.m. Shaded bands are 95% intervals; hours with fewer than 40 rated activities are left out (mostly the small hours).`, SRC);
  }

  /* ---------- profile builder (additive cells) ---------- */
  /* national SRS-style SE against the replicate SE gives a design effect for each measure */
  const sums = (p, k) => {
    let v = 0, vy = 0, vy2 = 0, vv = 0, n = 0;
    CELLS.forEach((c) => {
      for (const [d] of PD) { const want = p[d]; if (want ? c[d] !== want : false) return; }
      v += c[`v_${k}`] || 0; vy += c[`vy_${k}`] || 0; vy2 += c[`vy2_${k}`] || 0; vv += c[`vv_${k}`] || 0; n += c[`n_${k}`] || 0;
    });
    if (!v) return { n: 0 };
    const mu = vy / v, sd = Math.sqrt(Math.max(0, vy2 / v - mu * mu));
    return { est: mu, srs: sd * Math.sqrt(vv) / v, n };
  };
  const DEFT = {};
  MEAS.forEach((mm) => { const a = sums({}, mm.key), r = est(mm.src, "all", 1, mm.key); DEFT[mm.key] = a.srs ? Math.max(1, r.se / a.srs) : 1.5; });
  function profile() {
    const mm = m(), all = nat();
    const one = (p, label, color) => {
      const s = sums(p, st.m);
      if (s.n < 30) return { label, v: null, n: s.n };
      const se = s.srs * DEFT[st.m];
      return { label, v: s.est, lo: s.est - 1.96 * se, hi: s.est + 1.96 * se, color: color, text: f(s.est), se, n: s.n,
        tip: `${label}: ${f(s.est)} (approximate 95% interval ${f(s.est - 1.96 * se)} to ${f(s.est + 1.96 * se)})\n${S.int(s.n)} people${s.n < 100 ? " (few: read with caution)" : ""}` };
    };
    const A = one(P.pa, "Profile A", "#3b8273"), B = one(P.pb, "Profile B", "#6e5a99");
    const E0 = { label: "Everyone", v: all.est, lo: all.est - 1.96 * all.se, hi: all.est + 1.96 * all.se, color: S.NAVY, bold: true, text: f(all.est), tip: `Everyone: ${f(all.est)}` };
    S.dots(S.$("prof"), [A, B, E0], { lab: 120, rh: 34, zero: mm.unit === "%", d: mm.d, title: `${mm.label}: two profiles compared` });
    const dsc = (p, x) => `${x.v == null ? `fewer than 30 people (${S.int(x.n)})` : `${S.int(x.n)} people`}`;
    S.$("pdesc").innerHTML = `<b>Profile A:</b> ${S.esc(pdesc(P.pa))} (${dsc(P.pa, A)}). <b>Profile B:</b> ${S.esc(pdesc(P.pb))} (${dsc(P.pb, B)}). ${S.caption(`People in the Well-Being Module${mm.from2012 ? " (2012, 2013, 2021 for the ladder)" : ""}, all years pooled. ${isLife(mm) ? "Weighted by the respondent weight." : "Each person's own average over their rated activities, weighted by their activity weights, so the values add up to the national figure."} Intervals are approximate: a simple-random-sampling variance scaled by the national design effect (${S.fmt(DEFT[st.m], 2)}). Profiles of fewer than 30 people are not shown.`, SRC)}`;
    let say = "";
    if (A.v != null && B.v != null) {
      const d = A.v - B.v, se = Math.sqrt(A.se ** 2 + B.se ** 2), clear = Math.abs(d) > 1.96 * se;
      const better = (d > 0) === mm.up ? "A" : "B";
      say = clear ? `Profile ${better} fares better on ${mm.noun}${mm.up ? "" : " (lower is better)"}: ${f(better === "A" ? A.v : B.v)} against ${f(better === "A" ? B.v : A.v)}, a gap of ${S.fmt(Math.abs(d), mm.d)}${mm.unit === "%" ? " points" : ""} that is larger than the margin of error.` : `The two profiles are within the margin of error of each other on ${mm.noun} (${f(A.v)} and ${f(B.v)}). Try changing one menu at a time to find a trait that moves it.`;
    } else say = "One of the profiles fits fewer than 30 people. Set a menu or two back to Any to widen it.";
    S.$("psay").textContent = say;
  }

  /* ---------- groups ---------- */
  function groups() {
    const mm = m(), g = st.gdim, gl = GD.find(([k]) => k === g)[1], L = labs(mm.src, g);
    ttl("gtitle", st.gper === "chg", `${mm.label}, by ${gl.toLowerCase().replace("hispanic", "Hispanic")}${st.gper === "chg" ? ": change from 2010-13 to 2021" : st.gper === "all" ? "" : `, ${st.gper === "1" ? (mm.from2012 ? "2012-13" : "2010-13") : "2021"}`}`);
    const ref = st.gper === "chg" ? 0 : st.gper === "all" ? nat().est : est(mm.src, "period", Number(st.gper), st.m).est;
    const rows = [...L.keys()].map((l) => {
      const lab = clean(L.get(l));
      if (st.gper === "chg") return chgDot(lab, CHG[`${mm.src}|${g}|${l}|${st.m}`]);
      if (st.gper === "all") return dot(lab, est(mm.src, g, l, st.m), ref);
      const pl = Number(st.gper) * 100 + Number(l);
      return dot(lab, est(mm.src, `pg_${g}`, pl, st.m), ref);
    });
    TK.groups = { rows, ref };
    tkDraw("groups");
    S.dots(S.$("groups"), rows, { lab: 210, ref, zero: st.gper === "chg" || mm.unit === "%", d: mm.d, title: S.$("gtitle").textContent });
    S.$("gcap").innerHTML = S.caption(`${st.gper === "chg" ? "2021 minus 2010-13 for each group, with 95% intervals; the line marks no change. 2021 covers March to December." : `${isLife(mm) ? "People" : "Person-day averages over rated activities"} in each group; the line is the national value for the same years.`} Education is for people aged 25 and older; income is family income in nominal dollars from the CPS. ${colorNote(st.gper === "chg" ? "no change" : "the national value")}`, SRC);
  }

  /* ---------- nine kinds of days ---------- */
  function kinds() {
    const mm = m(), all = nat().est;
    ttl("ktitle", false, `${mm.label}, by the kind of day people had`);
    const rows = K.filter((r) => r.outcome === st.m).map((r) => {
      const p = S.PROFILES[r.k - 1];
      return { label: p.name, v: r.est, lo: r.est - 1.96 * r.se, hi: r.est + 1.96 * r.se, color: p.c, text: f(r.est),
        tip: `${p.name}: ${f(r.est)} (95% interval ${f(r.est - 1.96 * r.se)} to ${f(r.est + 1.96 * r.se)})\n${p.plain}\nEffective n ${S.int(r.neff)} people`, ring: judge(r.est, r.se, all) };
    }).sort((a, b) => (mm.up ? b.v - a.v : a.v - b.v));
    TK.kinds = { rows, ref: all };
    tkDraw("kinds");
    S.dots(S.$("kinds"), rows, { lab: 230, ref: all, zero: mm.unit === "%", d: mm.d, title: S.$("ktitle").textContent });
    const best = rows[0], worst = rows[rows.length - 1];
    S.$("kcap").innerHTML = S.caption(`Each diary counts toward every kind of day in proportion to how likely it is to belong to it (posterior probabilities from the nine-profile model of the whole diary day). ${isLife(mm) ? "Life-level answers are the person's, so this shows how people whose day looked like each kind rate their lives, not an effect of the day." : "Feelings were rated for activities on that same day."} Colors identify the kinds, as on the Kinds of days page. Best: ${S.esc(best.label)} (${f(best.v)}); worst: ${S.esc(worst.label)} (${f(worst.v)}). The line is the national value (${f(all)}).`, SRC);
  }

  /* ---------- geography ---------- */
  function geo() {
    const mm = m(), canAdj = !!mm.adj, adj = canAdj && st.adj === "1", o = adj ? `${st.m}_adj` : st.m;
    S.$("adj").hidden = !canAdj;
    const all = est(mm.src, "all", 1, o).est;
    const vals = {}, R = {};
    Object.keys(S.STATES).forEach((fp) => { const r = est(mm.src, "state", Number(fp), o); R[fp] = r; vals[fp] = r ? r.est : null; });
    ttl("mtitle", false, `${mm.label}, by state${adj ? " (adjusted for who lives there)" : ""}`);
    const tip = (fp) => { const r = R[fp]; return r ? `${S.STATES[fp].name}: ${f(r.est)} (95% interval ${f(r.est - 1.96 * r.se)} to ${f(r.est + 1.96 * r.se)})\nUnited States: ${f(all)}\n${S.int(r.n)} ${isLife(mm) ? "people" : "rated activities"}` : S.STATES[fp].name; };
    S.tileMap(S.$("map"), vals, { tip, d: mm.d, title: S.$("mtitle").textContent, vname: mm.label });
    S.$("mcap").innerHTML = `${canAdj ? "" : "Adjusted values are available for happy, meaningful, stressed and the life ladder. "}Darker: a higher value${mm.up ? " (better)" : " (worse)"}. Six equal-width color classes from the lowest to the highest state; four years pooled, so small states rest on a few hundred people.`;
    const rows = Object.keys(S.STATES).filter((fp) => R[fp]).map((fp) => ({ ...dot(S.STATES[fp].name, R[fp], all) })).sort((a, b) => (mm.up ? b.v - a.v : a.v - b.v));
    TK.states = { rows, ref: all };
    tkDraw("states");
    S.dots(S.$("rank"), rows, { lab: 150, ref: all, zero: false, rh: 20, d: mm.d, title: `States ranked: ${mm.label}` });
    ttl("rtitle", false, `${mm.label}, by region and division${adj ? " (adjusted)" : ""}`);
    const rr = [];
    [...labs(mm.src, "reg").keys()].forEach((l) => rr.push(dot(clean(labs(mm.src, "reg").get(l)), est(mm.src, "reg", l, o), all, { bold: true })));
    [...labs(mm.src, "div").keys()].forEach((l) => rr.push(dot(`· ${labs(mm.src, "div").get(l)}`, est(mm.src, "div", l, o), all)));
    S.dots(S.$("regions"), rr, { lab: 190, ref: all, zero: false, d: mm.d, title: S.$("rtitle").textContent });
  }

  /* ---------- key takeaways: worked out from the rows each chart just drew ---------- */
  const TK = {};
  const seOf = (r) => (r.hi - r.lo) / 3.92;
  const clear = (r, ref) => r.lo > ref || r.hi < ref;
  const gapTxt = (g, mm) => `${S.fmt(Math.abs(g), mm.d)} ${mm.unit === "%" ? "percentage points" : "points"}`;
  const better = (r, ref, mm) => (mm.up ? r.v > ref : r.v < ref);
  const listOf = (a) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);
  /* change views: how many rows moved by more than their margin of error */
  function chgNote(rows, what) {
    const n = rows.length, sig = rows.filter((r) => clear(r, 0));
    if (!n) return "";
    if (!sig.length) return `None of the ${n} ${what} changed by more than its margin of error between 2010-13 and 2021. The movements you see are the size that sampling alone produces, so read this chart as "no clear change".`;
    const named = sig.slice(0, 4).map((r) => `<b>${S.esc(r.label)}</b> (${fs(r.v)})`);
    return `Only ${sig.length} of the ${n} ${what} changed by more than the margin of error between 2010-13 and 2021: ${listOf(named)}${sig.length > 4 ? " and others" : ""}. The other ${n - sig.length} moved by amounts sampling alone could produce (gray dots), so treat them as "no clear change", not as small real changes.`;
  }
  /* Family income: daily feelings against the life ladder */
  function incomeNote(g) {
    const L = labs("pd", g), lv = [...L.keys()], lo = lv[0], hi = lv[lv.length - 1];
    const one = (k) => {
      const mm = M[k], a = est(mm.src, g, lo, k), b = est(mm.src, g, hi, k);
      const vals = lv.map((l) => est(mm.src, g, l, k)).filter(Boolean).map((r) => r.est);
      const d = b.est - a.est, sig = Math.abs(d) > 1.96 * Math.hypot(a.se, b.se);
      return { mm, sig, d, txt: sig ? `${d > 0 ? "rises" : "falls"} from ${f(a.est, mm)} (${S.esc(clean(L.get(lo)).replace(/ \(.*\)$/, ""))}) to ${f(b.est, mm)} (${S.esc(clean(L.get(hi)).replace(/ \(.*\)$/, ""))})`
        : `stays about the same, from ${f(a.est, mm)} (${S.esc(clean(L.get(lo)).replace(/ \(.*\)$/, ""))}) to ${f(b.est, mm)} (${S.esc(clean(L.get(hi)).replace(/ \(.*\)$/, ""))}), never more than ${gapTxt(Math.max(...vals) - Math.min(...vals), mm)} apart across income groups` };
    };
    const h = one("happy"), c = one("cantril");
    return `<b>Happy</b> (during the day, 0-6) ${h.txt}, while the <b>Life ladder</b> (life as a whole, 0-10) ${c.txt}.${c.sig && c.d > 0 && !h.sig ? " Income goes with how people judge their life overall much more than with how their day feels moment to moment." : c.sig && c.d > 0 && h.sig && h.d < 0 ? " Higher income goes with a better-rated life, but not with happier days; if anything, days feel slightly less happy." : ""}`;
  }
  function tkDraw(tab) {
    const mm = m(), el = `tk-${tab}`, T = TK[tab];
    if ((tab === "acts" || tab === "context") && isLife(mm)) return S.takeaway(el, "");
    if (!T || !T.rows) return S.takeaway(el, "");
    const rows = T.rows.filter((r) => r.v != null), ref = T.ref;
    if (rows.length < 2) return S.takeaway(el, "");
    const sorted = rows.slice().sort((a, b) => (mm.up ? b.v - a.v : a.v - b.v)), top = sorted[0], bot = sorted[sorted.length - 1];
    let h = "";
    const HI = mm.up ? "highest" : "lowest", LO = mm.up ? "lowest" : "highest", LB = mm.up ? "" : " (lower is better)";
    if (tab === "acts") {
      if (st.aper === "chg") h = chgNote(rows, "activities");
      else {
        const nb = rows.filter((r) => clear(r, ref) && better(r, ref, mm)).length, nw = rows.filter((r) => clear(r, ref) && !better(r, ref, mm)).length;
        h = `For ${S.esc(mm.noun)}${LB}, <b>${S.esc(top.label)}</b> is ${HI} (${f(top.v)}) and <b>${S.esc(bot.label)}</b> ${LO} (${f(bot.v)}), a gap of ${gapTxt(top.v - bot.v, mm)}. ${nb} activities are clearly better than a typical minute and ${nw} clearly worse; the other ${rows.length - nb - nw} are within their margin of error of average.`;
      }
    } else if (tab === "context") {
      const WITH = { "Alone": "alone", "Spouse or partner": "with a spouse or partner", "Own children": "with their own children", "Other family": "with other family", "Friends": "with friends",
        "Coworkers, clients, customers": "with coworkers or customers", "Other people": "with other people", "Interacting with someone": "interacting with someone", "Not interacting": "not interacting with anyone" };
      const A = [...labs("tb", "acat").keys()].map((l) => est("tb", "acat", l, st.m)).filter(Boolean).map((r) => r.est);
      const gc = Math.abs(top.v - bot.v), ga = Math.max(...A) - Math.min(...A);
      h = `For ${S.esc(mm.noun)}${LB}, time spent <b>${S.esc(WITH[top.label] || top.label)}</b> is ${HI} (${f(top.v)}) and time spent <b>${S.esc(WITH[bot.label] || bot.label)}</b> ${LO} (${f(bot.v)}), a gap of ${gapTxt(gc, mm)}. That is ${gc >= 0.8 * ga ? "about as large as" : gc >= 0.4 * ga ? "about half" : "much smaller than"} the gap between the best and worst activities (${gapTxt(ga, mm)}), so company ${gc >= 0.8 * ga ? "matters about as much as" : "matters less than"} what people are doing.`;
    } else if (tab === "groups") {
      if (st.gper === "chg") h = chgNote(rows, "groups");
      else if (st.gdim === "incband" || st.gdim === "inc3") h = incomeNote(st.gdim);
      else {
        const hi = rows.reduce((a, b) => (b.v > a.v ? b : a)), lo = rows.reduce((a, b) => (b.v < a.v ? b : a));
        const sig = hi.v - lo.v > 1.96 * Math.hypot(seOf(hi), seOf(lo));
        const ag = st.gdim === "age8" ? "Age " : "";
        h = `<b>${ag}${S.esc(hi.label)}</b> is highest (${f(hi.v)}) and <b>${ag}${S.esc(lo.label)}</b> lowest (${f(lo.v)}). ${sig ? `The gap of ${gapTxt(hi.v - lo.v, mm)} is larger than the margin of error, so it is a real difference between these groups, though not necessarily caused by the trait itself.` : `The gap of ${gapTxt(hi.v - lo.v, mm)} is within the margin of error, so these groups may not really differ.`}`;
      }
    } else if (tab === "kinds") {
      const ag = [...labs(mm.src, "age8").keys()].map((l) => est(mm.src, "age8", l, st.m)).filter(Boolean).map((r) => r.est);
      const gk = Math.abs(top.v - bot.v), ga = ag.length > 1 ? Math.max(...ag) - Math.min(...ag) : null;
      h = `For ${S.esc(mm.noun)}${LB}, <b>${S.esc(top.label)}</b> is ${HI} (${f(top.v)}) and <b>${S.esc(bot.label)}</b> ${LO} (${f(bot.v)}), a gap of ${gapTxt(gk, mm)}${ga != null ? `, ${gk > 1.5 * ga ? "several times" : gk > ga ? "larger than" : "no larger than"} the spread across age groups (${gapTxt(ga, mm)}). How a day is spent ${gk > ga ? "goes with feelings more strongly than" : "matters about as much as"} how old someone is` : ""}.`;
    } else if (tab === "states") {
      const nsig = rows.filter((r) => clear(r, ref)).length, moe = rows.map((r) => 1.96 * seOf(r)).sort((a, b) => a - b)[Math.floor(rows.length / 2)];
      const vh = rows.reduce((a, b) => (b.v > a.v ? b : a)), vl = rows.reduce((a, b) => (b.v < a.v ? b : a));
      h = `The highest state, <b>${S.esc(vh.label)}</b> (${f(vh.v)}), and the lowest, <b>${S.esc(vl.label)}</b> (${f(vl.v)}), differ by ${gapTxt(vh.v - vl.v, mm)}, but a typical state's margin of error is about ±${gapTxt(moe, mm)}. Only ${nsig} of ${rows.length} states are clearly different from the national average (colored dots); for the rest, the difference could be chance. Treat the ranking as rough.`;
    }
    S.takeaway(el, h);
  }

  /* only the open tab is drawn (hidden charts have no width); switching tabs draws the new one */
  const PANE = { acts: [() => activities()], context: [() => context()], groups: [() => groups(), () => profile()], kinds: [() => kinds()], states: [() => geo()] };
  const tabOff = (t) => { const b = S.$("wbtabs").querySelector(`[data-tab="${t}"]`); return !b || b.classList.contains("feat-off"); };
  function pane() {
    if (tabOff(st.tab) && !S.isAdmin()) st.tab = TABS.find((t) => !tabOff(t)) || st.tab;
    S.$("wbtabs").querySelectorAll("[data-tab]").forEach((b) => { const on = b.dataset.tab === st.tab; b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1; });
    document.querySelectorAll(".tabpane").forEach((p) => { p.hidden = p.dataset.tab !== st.tab; });
    PANE[st.tab].forEach((fn) => fn());
    tkDraw(st.tab);
  }
  S.$("wbtabs").addEventListener("click", (e) => {
    const b = e.target.closest("[data-tab]");
    if (!b || b.dataset.tab === st.tab) return;
    st.tab = b.dataset.tab; pane(); save();
  });
  S.$("wbtabs").addEventListener("keydown", (e) => {
    if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    const vis = TABS.filter((t) => !tabOff(t) || S.isAdmin()), i = vis.indexOf(st.tab);
    st.tab = vis[(i + (e.key === "ArrowRight" ? 1 : vis.length - 1)) % vis.length]; pane(); save();
    S.$("wbtabs").querySelector(`[data-tab="${st.tab}"]`).focus();
  });
  document.addEventListener("sel-features", () => { if (tabOff(st.tab) && !S.isAdmin()) pane(); });

  function draw() {
    header(); insights(); pane();
    const mm = m();
    S.$("cap").innerHTML = S.caption(`ATUS Well-Being Module: 41,467 people aged 15+ in 2010, 2012, 2013 and March-December 2021, each rating three randomly chosen activities from their diary day. ${isLife(mm) ? "Life-level items use the respondent weight (WUFINLWGT)." : "Activity, company, place and hour charts use the time weight (activity weight × the respondent's total minutes in ratable activities, WRTELIG); groups, profiles, kinds of days and states use the person-day weight."} 95% intervals from the 160 successive-difference replicate weights, except the profile builder (approximate). Blue and rust mark values better or worse than the comparison; this is a screen, not a formal test, and with many comparisons a few will differ by chance.`, SRC);
    save();
  }
  draw();
  S.onResize(draw);
})();
