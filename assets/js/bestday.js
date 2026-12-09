/* Build your best day: target feelings within a budget, matched to clusters of
   real Well-Being Module days, whose diaries are summarized.
   Data: pl_pct, pl_meta, pl_clus, pl_hour, pl_trans (code/15f_dashboard_perfect_life.do). */
(async () => {
  "use strict";
  const S = window.SEL;
  let PCT, META, CL, HR, TR;
  try { [PCT, META, CL, HR, TR] = await Promise.all(["pl_meta", "pl_meta", "pl_clus", "pl_hour", "pl_trans"].map((n) => S.csv(n))); } catch (e) { S.fail(e); return; }
  const SRC = "BLS American Time Use Survey and Well-Being Module, 2010, 2012, 2013 and 2021; Social Ecology Lab calculations.";
  const MT = {}; META.forEach((r) => { MT[r.key] = r.value; });
  const BUDGET = MT.budget;

  /* ---------- feelings and the percentile lookup ---------- */
  const FEEL = [
    { k: "happy", label: "Happy", up: true, lo: "Not at all", hi: "Very happy", goal: "more happiness" },
    { k: "meaning", label: "Meaningful", up: true, lo: "Not at all", hi: "Very meaningful", goal: "more meaning" },
    { k: "stress", label: "Stressed", up: false, lo: "Not at all", hi: "Very stressed", goal: "less stress" },
    { k: "sad", label: "Sad", up: false, lo: "Not at all", hi: "Very sad", goal: "less sadness" },
    { k: "tired", label: "Tired", up: false, lo: "Not at all", hi: "Very tired", goal: "less tiredness" },
    { k: "pain", label: "In pain", up: false, lo: "No pain", hi: "A lot of pain", goal: "less pain" },
  ];
  /* points: 20 per standard deviation from the national mean, in the better direction */
  const cost = (k, v) => { const f = FEEL.find((x) => x.k === k); return 20 * (f.up ? 1 : -1) * (v - MT[`m_${k}`]) / MT[`sd_${k}`]; };
  const MED = {};
  FEEL.forEach((f) => { MED[f.k] = Math.round(MT[`m_${f.k}`] * 10) / 10; });

  /* ---------- labels ---------- */
  const ACT = ["Sleep", "Grooming and personal care", "Eating and drinking", "Work", "Education", "Housework and cooking", "Home upkeep, pets, garden, finances",
    "Caring for children at home", "Caring for other people", "Shopping and services", "TV", "Socializing and talking", "Relaxing, reading, games, computer",
    "Arts, events and hobbies", "Sports and exercise", "Religious and volunteer", "Phone, mail, e-mail", "Travel", "Other"];
  const DOW = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const WITH = [["w_alone", "Alone"], ["w_spouse", "Spouse or partner"], ["w_kid", "Own children"], ["w_family", "Other family"], ["w_friend", "Friends"], ["w_cowork", "Coworkers, clients, customers"], ["w_other", "Other people"]];
  const WHERE = [["l_home", "At home"], ["l_work", "At work"], ["l_oth", "At someone else's home"], ["l_out", "Out: stores, restaurants, worship, school, other places"], ["l_nature", "Outdoors away from home"], ["l_move", "On the move (car, transit, walking)"]];
  const CIRC = [
    ["e", "Employment", [[2, "Employed"], [1, "Not employed"]]],
    ["k", "Child under 18 at home", [[2, "Yes"], [1, "No"]]],
    ["a", "Age", [[1, "15-34"], [2, "35-64"], [3, "65 and older"]]],
  ];

  /* ---------- state ---------- */
  const st = { c: {}, v: {} };
  CIRC.forEach(([d, , o]) => { const p = Number(S.param(d)); if (o.some(([x]) => x === p)) st.c[d] = p; });
  const pv = String(S.param("t") || "").split(",").map(Number);
  FEEL.forEach((f, i) => { st.v[f.k] = pv.length === 6 && pv.every((x) => x >= 0 && x <= 6) ? pv[i] : MED[f.k]; });
  const total = (v = st.v) => FEEL.reduce((s, f) => s + cost(f.k, v[f.k]), 0);
  /* a shared link that overspends is scaled back to the medians */
  if (total() > BUDGET + 0.5) FEEL.forEach((f) => { st.v[f.k] = MED[f.k]; });

  /* ---------- controls ---------- */
  S.$("circ").innerHTML = CIRC.map(([d, lab, o]) => `<label>${S.esc(lab)}<select data-d="${d}"><option value="">Any</option>${o.map(([v, l]) => `<option value="${v}"${st.c[d] === v ? " selected" : ""}>${S.esc(l)}</option>`).join("")}</select></label>`).join("");
  S.$("circ").addEventListener("change", (e) => { const s = e.target.closest("select"); if (!s) return; if (s.value) st.c[s.dataset.d] = Number(s.value); else delete st.c[s.dataset.d]; results(); });

  S.$("sliders").innerHTML = FEEL.map((f) => `<div class="bdsl" data-k="${f.k}">
      <div class="bdtop"><label for="sl_${f.k}">${S.esc(f.label)}</label><output id="o_${f.k}"></output><span class="bdcost" id="c_${f.k}"></span></div>
      <input type="range" id="sl_${f.k}" min="0" max="6" step="0.1" value="${st.v[f.k]}" aria-describedby="h_${f.k}">
      <div class="bdends" id="h_${f.k}"><span>0 · ${S.esc(f.lo)}</span><span class="bdmed">average day: ${S.fmt(MT[`m_${f.k}`], 1)}</span><span>${S.esc(f.hi)} · 6</span></div>
    </div>`).join("");
  let warn = "";
  S.$("sliders").addEventListener("input", (e) => {
    const inp = e.target.closest("input[type=range]");
    if (!inp) return;
    const k = inp.closest(".bdsl").dataset.k, want = Number(inp.value), old = st.v[k];
    const v = { ...st.v, [k]: want };
    warn = "";
    if (total(v) > BUDGET && cost(k, want) > cost(k, old)) {
      /* walk from the old value toward the wanted one; stop at the last step that fits */
      const dir = want > old ? 1 : -1;
      let ok = old;
      for (let i = Math.round(old * 10) + dir; dir > 0 ? i <= Math.round(want * 10) : i >= Math.round(want * 10); i += dir) {
        v[k] = i / 10;
        if (total(v) <= BUDGET) ok = i / 10; else break;
      }
      st.v[k] = ok;
      inp.value = ok;
      warn = `Budget used up. To get ${FEEL.find((f) => f.k === k).goal}, settle for a little less on another feeling.`;
    } else st.v[k] = want;
    sliders();
    clearTimeout(sliders.t);
    sliders.t = setTimeout(results, 120);
  });

  /* starting points: spend the budget on priorities in order */
  const PRESETS = [
    ["Typical day", []],
    ["Joyful", ["happy", "meaning"]],
    ["Calm", ["stress", "sad"]],
    ["Meaningful", ["meaning", "happy"]],
    ["Rested and pain-free", ["tired", "pain"]],
    ["A bit of everything", ["happy", "meaning", "stress", "sad", "tired", "pain"]],
  ];
  function preset(order) {
    const v = {}; FEEL.forEach((f) => { v[f.k] = MED[f.k]; });
    if (order.length === 6) {
      /* round robin, one step at a time */
      let moved = true;
      while (moved) {
        moved = false;
        for (const k of order) {
          const f = FEEL.find((x) => x.k === k), nv = Math.round((v[k] + (f.up ? 0.1 : -0.1)) * 10) / 10;
          if (nv < 0 || nv > 6) continue;
          const t = { ...v, [k]: nv };
          if (total(t) <= BUDGET) { v[k] = nv; moved = true; }
        }
      }
    } else {
      order.forEach((k) => {
        const f = FEEL.find((x) => x.k === k);
        for (let i = 1; i <= 60; i++) { const nv = Math.round((v[k] + (f.up ? 0.1 : -0.1)) * 10) / 10; if (nv < 0 || nv > 6) break; const t = { ...v, [k]: nv }; if (total(t) > BUDGET) break; v[k] = nv; }
      });
    }
    return v;
  }
  S.$("presets").innerHTML = PRESETS.map(([n], i) => `<button type="button" class="btn" data-p="${i}">${S.esc(n)}</button>`).join("");
  S.$("presets").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-p]");
    if (!b) return;
    st.v = preset(PRESETS[Number(b.dataset.p)][1]);
    FEEL.forEach((f) => { S.$(`sl_${f.k}`).value = st.v[f.k]; });
    warn = "";
    sliders(); results();
  });

  function sliders() {
    const used = total();
    FEEL.forEach((f) => {
      S.$(`o_${f.k}`).textContent = S.fmt(st.v[f.k], 1);
      const c = cost(f.k, st.v[f.k]);
      S.$(`c_${f.k}`).textContent = Math.abs(c) < 0.5 ? "no points" : c > 0 ? `uses ${S.fmt(c, 0)} points` : `frees ${S.fmt(-c, 0)} points`;
      S.$(`c_${f.k}`).className = `bdcost${c > 0.5 ? " use" : c < -0.5 ? " free" : ""}`;
    });
    const p = Math.max(0, Math.min(100, 100 * used / BUDGET));
    S.$("budget").innerHTML = `<div class="bdmeter" role="meter" aria-valuemin="0" aria-valuemax="${S.fmt(BUDGET, 0)}" aria-valuenow="${S.fmt(Math.max(0, used), 0)}" aria-label="Budget points used"><i style="width:${p}%"></i></div>
      <div><b>${S.fmt(Math.max(0, used), 0)} of ${S.fmt(BUDGET, 0)} points used.</b> ${used < BUDGET - 1 ? `${S.fmt(BUDGET - used, 0)} left to spend.` : "Budget spent."} ${warn ? `<span class="bdwarn">${S.esc(warn)}</span>` : ""}</div>`;
    S.$("bcap").innerHTML = `Points measure how unusual a feeling is: moving a slider from the average day toward the better end costs 20 points per standard deviation of that feeling across real days (each is rated 0-6), so a step on a feeling that varies little, like sadness, costs more. The budget, ${S.fmt(BUDGET, 0)} points, is what one real day in four achieves across all six. Accepting a worse-than-typical level on one feeling frees points for another.`;
  }

  /* ---------- matching ---------- */
  const inPool = (c) => CIRC.every(([d]) => !st.c[d] || c[d] === st.c[d]);
  const TRC = {};
  TR.forEach((r) => { (TRC[r.c] = TRC[r.c] || []).push(r); });
  const HRC = {};
  HR.forEach((r) => { (HRC[r.c] = HRC[r.c] || [])[r.h] = r; });

  function match() {
    const T = FEEL.map((f) => st.v[f.k]);
    const pool = CL.filter(inPool);
    const N = pool.reduce((s, c) => s + c.n, 0);
    const ds = pool.map((c) => ({ c, d: Math.sqrt(FEEL.reduce((s, f, i) => s + ((c[`m_${f.k}`] - T[i]) / MT[`sd_${f.k}`]) ** 2, 0)) })).sort((a, b) => a.d - b.d);
    const need = Math.min(N, Math.max(1000, 0.05 * N));
    let cum = 0, last = 0;
    const near = [];
    for (const x of ds) { near.push(x); cum += x.c.n; last = x.d; if (cum >= need) break; }
    const dmax = last * 1.05 + 1;
    near.forEach((x) => { x.wt = x.c.w * (1 - (x.d / dmax) ** 3) ** 3; });
    return { T, pool, N, near, base: pool.map((c) => ({ c, wt: c.w })) };
  }
  const avg = (set, key) => { let s = 0, w = 0; set.forEach((x) => { const v = x.c[key]; if (v != null && !Number.isNaN(v)) { s += x.wt * v; w += x.wt; } }); return w ? s / w : null; };
  const avgC = (set) => { let s = 0, w = 0; set.forEach((x) => { if (x.c.w_cantril > 0 && x.c.cantril != null) { const ww = x.wt * x.c.w_cantril / x.c.w; s += ww * x.c.cantril; w += ww; } }); return w ? s / w : null; };
  const share = (set, d, v) => { let s = 0, w = 0; set.forEach((x) => { w += x.wt; if (x.c[d] === v) s += x.wt; }); return 100 * s / w; };
  const hours = (set) => {
    const out = [];
    for (let h = 0; h < 24; h++) { const o = { h }; for (let j = 1; j <= 12; j++) { let s = 0, w = 0; set.forEach((x) => { const r = (HRC[x.c.c] || [])[h]; if (r) { s += x.wt * r[`sh${j}`]; w += x.wt; } }); o[`sh${j}`] = w ? s / w : 0; } out.push(o); }
    return out;
  };
  const trans = (set) => {
    const m = {}; let w = 0;
    set.forEach((x) => { w += x.wt; (TRC[x.c.c] || []).forEach((r) => { const k = `${r.f}>${r.t}`; m[k] = (m[k] || 0) + x.wt * r.r; }); });
    Object.keys(m).forEach((k) => { m[k] /= w; });
    return m;
  };

  /* ---------- results ---------- */
  function results() {
    const R = match(), A = R.near, B = R.base;
    const nPeople = A.reduce((s, x) => s + x.c.n, 0);
    const circTxt = Object.keys(st.c).length ? `people like you (${CIRC.filter(([d]) => st.c[d]).map(([d, lab, o]) => `${lab.toLowerCase()}: ${o.find(([v]) => v === st.c[d])[1].toLowerCase()}`).join("; ")})` : "everyone";
    const baseLab = Object.keys(st.c).length ? "People like you" : "Everyone";

    /* match picture: 0-6 track per feeling */
    const W = Math.max(S.$("match").clientWidth || 440, 280), lab = 92, R0 = 16, rh = 40, H = FEEL.length * rh + 30;
    const x = (v) => lab + (W - lab - R0) * v / 6;
    let s = `<svg width="${W}" height="${H}" role="img" aria-label="Target feelings against the closest real days">`;
    for (let v = 0; v <= 6; v++) s += `<line class="ax" x1="${x(v)}" x2="${x(v)}" y1="4" y2="${H - 22}"/><text class="m" x="${x(v)}" y="${H - 8}" font-size="10.5" text-anchor="middle">${v}</text>`;
    const rows = [];
    FEEL.forEach((f, i) => {
      const y = 4 + rh * i + rh / 2, a = avg(A, `m_${f.k}`), b = avg(B, `m_${f.k}`), t = st.v[f.k];
      rows.push([f.label, S.fmt(t, 1), S.fmt(a, 2), S.fmt(b, 2)]);
      s += `<g data-tip="${S.esc(`${f.label}\nYour target: ${S.fmt(t, 1)}\nClosest real days: ${S.fmt(a, 2)}\n${baseLab}: ${S.fmt(b, 2)}`)}"><rect x="0" y="${y - rh / 2}" width="${W}" height="${rh}" fill="transparent"/>`;
      s += `<text x="${lab - 8}" y="${y + 4}" font-size="12.5" text-anchor="end">${S.esc(f.label)}</text>`;
      s += `<line x1="${x(Math.min(t, a))}" x2="${x(Math.max(t, a))}" y1="${y}" y2="${y}" stroke="${S.GOLD}" stroke-width="3" opacity=".5"/>`;
      s += `<circle cx="${x(b)}" cy="${y}" r="5" fill="#fff" stroke="#8d979e" stroke-width="2"/>`;
      s += `<circle cx="${x(a)}" cy="${y}" r="6" fill="${S.NAVY}" stroke="#fff"/>`;
      s += `<path d="M${x(t)},${y - 8}l7,8l-7,8l-7,-8z" fill="${S.GOLD}" stroke="#7a6420" stroke-width=".8"/></g>`;
    });
    s += "</svg>";
    S.$("match").innerHTML = `<div class="key"><span><i style="background:${S.GOLD};transform:rotate(45deg)"></i>Your target</span><span><i style="background:${S.NAVY};border-radius:50%"></i>Closest real days</span><span><i style="background:#fff;border:2px solid #8d979e;border-radius:50%"></i>${baseLab}</span></div>${s}
      <details class="dtable"><summary>Show the numbers</summary><table class="t"><tr><th>Feeling (0-6)</th><th class="n">Target</th><th class="n">Closest days</th><th class="n">${baseLab}</th></tr>${rows.map((r) => `<tr><td>${r[0]}</td><td class="n">${r[1]}</td><td class="n">${r[2]}</td><td class="n">${r[3]}</td></tr>`).join("")}</table></details>`;
    const gap = Math.sqrt(FEEL.reduce((q, f, i) => q + ((avg(A, `m_${f.k}`) - R.T[i]) / MT[`sd_${f.k}`]) ** 2, 0) / 6);
    S.$("mcap").innerHTML = S.caption(`The closest real days are the ${S.int(nPeople)} diaries (of ${S.int(R.N)} among ${S.esc(circTxt)}) in the groups of days nearest your target, weighted by how near. On average they sit ${S.fmt(gap, 2)} standard deviations from your target on each feeling${gap > 0.5 ? ": a loose match, because few real days look like this" : gap > 0.25 ? ": a fair match" : ": a close match"}.`, SRC);

    /* who */
    const cA = avgC(A), cB = avgC(B), rA = avg(A, "rested"), rB = avg(B, "rested");
    const tiles = [
      [`${S.fmt(cA, 1)}`, "life ladder (0-10)", `${baseLab}: ${S.fmt(cB, 1)}`],
      [`${S.fmt(rA, 0)}%`, "woke up rested", `${baseLab}: ${S.fmt(rB, 0)}%`],
    ];
    if (!st.c.e) tiles.push([`${S.fmt(share(A, "e", 2), 0)}%`, "employed", `${baseLab}: ${S.fmt(share(B, "e", 2), 0)}%`]);
    else if (!st.c.a) tiles.push([`${S.fmt(share(A, "a", 3), 0)}%`, "aged 65 or older", `${baseLab}: ${S.fmt(share(B, "a", 3), 0)}%`]);
    else if (!st.c.k) tiles.push([`${S.fmt(share(A, "k", 2), 0)}%`, "with a child at home", `${baseLab}: ${S.fmt(share(B, "k", 2), 0)}%`]);
    S.$("who").innerHTML = tiles.map(([b, l, c]) => `<div class="stile"><div class="big">${b}</div><div>${l}</div><div class="cap">${S.esc(c)}</div></div>`).join("");

    /* time */
    const trow = ACT.map((l, i) => { const a = avg(A, `t_${i + 1}`), b = avg(B, `t_${i + 1}`); return { l, a, b, d: a - b }; });
    const ts = trow.slice().sort((p, q) => q.d - p.d);
    S.bars(S.$("time"), ts.map((r) => ({ label: r.l, v: r.a / 60, ref: r.b / 60, text: `${S.hm(r.a)} (${r.d >= 0 ? "+" : "−"}${S.hm(Math.abs(r.d))})`, tip: `${r.l}\nClosest days: ${S.hm(r.a)} per day\n${baseLab}: ${S.hm(r.b)}` })), { lab: 230, vname: "Hours per day, closest days", refname: baseLab, title: "Time for each activity", zoom: false });
    S.$("tcap").innerHTML = S.caption(`Hours per day, averaged over everyone in the group (including people who did none), across all 24 hours. Gold ticks: ${S.esc(circTxt)}. Text: time in the closest days and the difference.`, SRC);
    const more = ts.filter((r) => r.d > 10).slice(0, 3), less = ts.slice().reverse().filter((r) => r.d < -10).slice(0, 3);
    const lst = (a) => a.map((r) => `${S.lc(r.l)} (${r.d > 0 ? "+" : "−"}${S.hm(Math.abs(r.d))})`).join(", ");
    S.$("say").innerHTML = `${more.length ? `Compared with ${S.esc(circTxt)}, people whose days felt like yours spent more time on <b>${lst(more)}</b>` : `Their time use is close to that of ${S.esc(circTxt)}`}${less.length ? `, and less on <b>${lst(less)}</b>.` : "."} ${cA != null && cB != null ? `They also rate their lives ${Math.abs(cA - cB) < 0.15 ? "about the same" : cA > cB ? "higher" : "lower"} on the 0-10 ladder (${S.fmt(cA, 1)} against ${S.fmt(cB, 1)}).` : ""}`;

    /* frequency */
    const frow = ACT.map((l, i) => ({ l, a: avg(A, `p_${i + 1}`), b: avg(B, `p_${i + 1}`) })).filter((r) => r.b < 95 || r.a < 95).sort((p, q) => q.a - q.b - (p.a - p.b));
    S.bars(S.$("freq"), frow.map((r) => ({ label: r.l, v: 7 * r.a / 100, ref: 7 * r.b / 100, text: `${S.fmt(7 * r.a / 100, 1)} days a week`, tip: `${r.l}\nClosest days: ${S.fmt(r.a, 0)}% of days (about ${S.fmt(7 * r.a / 100, 1)} days a week)\n${baseLab}: ${S.fmt(r.b, 0)}%` })), { lab: 230, vname: "Days a week, closest days", refname: baseLab, title: "How often", zoom: false });
    S.$("fcap").innerHTML = S.caption(`Share of the closest days that included the activity at all, shown as days per week (share × 7). Each person kept one diary, so this is a population rate, not anyone's actual week. Activities nearly everyone does every day (sleep, grooming, eating) are left out. Sorted by the difference from ${S.esc(circTxt)} (gold ticks).`, SRC);

    /* hours */
    const hr = hours(A);
    const slots = [];
    for (let i = 0; i < 24; i++) { const r = hr[(i + 4) % 24]; for (let q = 0; q < 4; q++) { const o = { s: i * 4 + q }; for (let j = 1; j <= 12; j++) o[`sh${j}`] = r[`sh${j}`]; slots.push(o); } }
    S.$("hkey").innerHTML = S.ACTS.map((a) => `<span><i style="background:${a.c}"></i>${S.esc(a.label)}</span>`).join("");
    S.tempogram(S.$("hours"), slots, { smooth: 2, title: "Share of the closest days in each activity, hour by hour" });
    const hb = hours(B);
    const cells = Array.from({ length: 24 }, (_, i) => {
      const h = (i + 4) % 24, r = hr[h], rb = hb[h];
      let top = 1; for (let j = 2; j <= 12; j++) if (r[`sh${j}`] > r[`sh${top}`]) top = j;
      const a = S.ACTS[top - 1];
      const diff = S.ACTS.map((q) => ({ q, d: r[`sh${q.k}`] - rb[`sh${q.k}`] })).sort((p, q2) => q2.d - p.d)[0];
      return `<div style="background:${a.c};color:${S.dark(a.c) ? "#fff" : "#24313b"}" data-tip="${S.esc(`${S.clock(i * 60)}: most often ${a.label.toLowerCase()} (${S.fmt(r[`sh${top}`], 0)}%)${diff.d > 3 ? `\nMore than ${baseLab.toLowerCase()}: ${diff.q.label.toLowerCase()} (+${S.fmt(diff.d, 0)} points)` : ""}`)}">${a.ltr}</div>`;
    }).join("");
    S.$("ribbon").innerHTML = `<p class="cap" style="margin:8px 0 3px"><b>The most common activity each hour</b>, 4 a.m. to 4 a.m. (letters match the key):</p><div class="bdribbon" role="img" aria-label="Most common activity at each hour">${cells}</div>`;
    S.$("hcap").innerHTML = S.caption("Share of all time in the closest days spent in each activity, by clock hour (each hour drawn as four equal quarter hours). Weekdays and weekends together; see the day-of-week chart for their mix.", SRC);

    /* day of week */
    S.bars(S.$("dow"), DOW.map((d, i) => { const a = avg(A, `d${i + 1}`), b = avg(B, `d${i + 1}`); return { label: d, v: a, ref: b, text: `${S.fmt(a, 0)}%`, tip: `${d}\nClosest days: ${S.fmt(a, 1)}%\n${baseLab}: ${S.fmt(b, 1)}%` }; }), { lab: 100, vname: "% of closest days", refname: baseLab, title: "Which days of the week", zoom: false });
    const wk = avg(A, "d1") + avg(A, "d7"), wkb = avg(B, "d1") + avg(B, "d7");
    S.$("dcap").innerHTML = S.caption(`Diaries are spread evenly over the week by design, so a lifestyle that leans to one day shows it. Saturday and Sunday make up ${S.fmt(wk, 0)}% of the closest days and ${S.fmt(wkb, 0)}% for ${S.esc(circTxt)} (gold ticks).`, SRC);

    /* with whom, where */
    S.bars(S.$("with"), WITH.map(([k, l]) => { const a = avg(A, k), b = avg(B, k); return { label: l, v: a / 60, ref: b / 60, text: S.hm(a), tip: `${l}\nClosest days: ${S.hm(a)}\n${baseLab}: ${S.hm(b)}` }; }), { lab: 190, vname: "Hours, closest days", refname: baseLab, title: "With whom", zoom: false });
    S.$("wcap").innerHTML = S.caption("Hours per day of activities with each kind of person present (several can be present at once). Not asked for sleep, grooming and private activities.", SRC);
    S.bars(S.$("where"), WHERE.map(([k, l]) => { const a = avg(A, k), b = avg(B, k); return { label: l, v: a / 60, ref: b / 60, text: S.hm(a), tip: `${l}\nClosest days: ${S.hm(a)}\n${baseLab}: ${S.hm(b)}` }; }), { lab: 210, vname: "Hours, closest days", refname: baseLab, title: "Where (awake hours)", zoom: false });
    S.$("lcap").innerHTML = S.caption("Hours per day by place, excluding sleep. Place is not recorded for grooming and private activities, so rows sum to less than the waking day.", SRC);

    /* sequences */
    const tA = trans(A), tB = trans(B);
    const tl = Object.keys(tA).map((k) => { const [f, t] = k.split(">").map(Number); return { f, t, a: tA[k], b: tB[k] || 0 }; })
      .filter((r) => r.a >= 8 && r.f !== 1 && r.t !== 1 && r.f !== 2 && r.t !== 2)
      .map((r) => ({ ...r, lift: (r.a + 1) / (r.b + 1) }));
    const up = tl.slice().sort((p, q) => q.lift - p.lift).slice(0, 8);
    const common = tl.slice().sort((p, q) => q.a - p.a).slice(0, 5);
    const trow2 = (r) => `<tr><td>${S.esc(ACT[r.f - 1])} → ${S.esc(ACT[r.t - 1])}</td><td class="n">${S.fmt(r.a, 0)}</td><td class="n">${S.fmt(r.b, 0)}</td><td class="n">${S.fmt(r.lift, 1)}×</td></tr>`;
    S.$("seq").innerHTML = `<table class="t"><tr><th>Moves more typical of these days</th><th class="n">Per 100 days</th><th class="n">${baseLab}</th><th class="n">Ratio</th></tr>${up.map(trow2).join("")}
      <tr class="dom"><td colspan="4">Most common moves in these days</td></tr>${common.map(trow2).join("")}</table>`;
    S.$("scap").innerHTML = S.caption(`A move is one activity followed directly by a different one in the diary, counted per 100 days. Moves into and out of sleep and grooming are left out, as are moves seen fewer than 8 times per 100 days. Ratio: how much more often the move happens in the closest days than for ${S.esc(circTxt)}.`, SRC);

    S.$("sum").innerHTML = `<b>Your day:</b> ${FEEL.map((f) => `${f.label.toLowerCase()} ${S.fmt(st.v[f.k], 1)}`).join(" · ")} <span class="cap">· matched to ${S.int(nPeople)} real days</span>`;
    S.$("cap").innerHTML = S.caption(`The feelings are day-level averages of the three activities each person rated (0-6). Matching measures distance in standard deviations of each feeling, as the budget does. The budget and matching use all respondents; your circumstances choose whose days are matched. Only summaries of groups of 60 or more people are used. ${S.esc(MT.people ? `${S.int(MT.people)} people` : "")} in 271 groups.`, SRC);
    S.setParams({ t: FEEL.map((f) => S.fmt(st.v[f.k], 1)).join(","), e: st.c.e || "", k: st.c.k || "", a: st.c.a || "" });
  }

  sliders();
  results();
  S.onResize(results);
})();
