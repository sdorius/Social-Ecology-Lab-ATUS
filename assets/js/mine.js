/* My day: a student gives a few traits, paints a typical weekday and Saturday in
   eight big categories, and gets a kind of day from the latent profile model.
   The comparison with groups is on Compare your day (compare.js).
   Everything is kept in localStorage; nothing leaves the browser. */
(async () => {
  "use strict";
  const S = window.SEL, M = window.MYDAY, CAT = M.CAT, half = M.half;
  let MOD, PR, WE, WK;
  try { [MOD, PR, WE, WK] = await Promise.all([S.csv("lpa_model"), S.csv("lpa_profiles"), S.csv("wb_est"), S.csv("wb_kind")]); } catch (e) { S.fail(e); return; }
  const P = S.PROFILES;
  const st = M.load();
  const save = () => M.save(st);
  const hrsOf = (w) => M.hrsOf(st, w);

  /* ---------- 1. about you ---------- */
  S.$("me").innerHTML = `<label>Age<input type="number" data-me="age" min="15" max="99" placeholder="e.g. 20" style="width:80px" value="${S.esc(st.me.age)}"></label>` +
    M.ME.map((m) => `<label>${m.label}<select data-me="${m.k}">${m.opts.map((o, i) => `<option value="${i}"${i === st.me[m.k] ? " selected" : ""}>${o}</option>`).join("")}</select></label>`).join("");
  S.$("me").addEventListener("input", (e) => {
    const t = e.target.closest("[data-me]");
    if (!t) return;
    st.me[t.dataset.me] = t.dataset.me === "age" ? t.value : Number(t.value);
    save();
  });

  /* ---------- 2. painter ---------- */
  const whichSeg = () => S.seg(S.$("which"), [{ v: "wk", label: "Typical weekday" }, { v: "sat", label: "Saturday" }], st.which, (v) => { st.which = v; save(); paint(); });
  whichSeg();
  function brushes() {
    S.$("brushes").innerHTML = CAT.slice(1).map((c) => `<button type="button" data-b="${c.k}" aria-pressed="${st.brush === c.k}" style="--c:${c.c}" title="${S.esc(c.ex)}"><i></i><span><b>${c.label}</b><small>${S.esc(c.ex)}</small></span></button>`).join("") +
      `<button type="button" data-b="0" aria-pressed="${st.brush === 0}" style="--c:#fff" title="Clear blocks"><i style="border:1px dashed #999"></i><span><b>Eraser</b><small>clear a block</small></span></button>`;
  }
  S.$("brushes").addEventListener("click", (e) => { const b = e.target.closest("[data-b]"); if (!b) return; st.brush = Number(b.dataset.b); save(); brushes(); });
  brushes();
  function paint() {
    const day = st[st.which];
    const col = (from) => `<div class="pcol">${Array.from({ length: 24 }, (_, j) => { const i = from + j, c = CAT[day[i]]; return `<div class="pcell${i % 2 ? "" : " hr"}" data-i="${i}" style="${c ? `--c:${c.c}` : ""}"><span class="pt">${i % 2 ? "" : half(i)}</span><span class="pb${c ? " on" : ""}${c && !S.dark(c.c) ? " dk" : ""}">${c ? S.esc(c.label) : ""}</span></div>`; }).join("")}</div>`;
    S.$("painter").innerHTML = col(0) + col(24);
    S.$("tv").value = st.tv[st.which];
    S.$("shop").checked = !!st.shop[st.which];
    const n = day.filter((v) => v).length;
    S.$("filled").innerHTML = `<div class="meter" style="width:180px;display:inline-block;vertical-align:middle"><i style="width:${100 * n / 48}%;background:var(--navy)"></i></div> ${S.fmt(n / 2, 1)} of 24 hours filled`;
    hours();
  }
  let painting = false, lastI = null;
  const one = (i) => {
    const day = st[st.which];
    if (day[i] === st.brush) return;
    day[i] = st.brush;
    const el = S.$("painter").querySelector(`.pcell[data-i="${i}"]`), c = CAT[st.brush];
    if (c) el.style.setProperty("--c", c.c); else el.style.removeProperty("--c");
    const pb = el.querySelector(".pb");
    pb.textContent = c ? c.label : "";
    pb.classList.toggle("on", !!c);
    pb.classList.toggle("dk", !!c && !S.dark(c.c));
  };
  /* paint every block between the last one painted and this one, so fast drags leave no gaps */
  const set = (el) => {
    if (!el || el.dataset.i == null) return;
    const i = Number(el.dataset.i);
    if (lastI == null) one(i);
    else for (let j = Math.min(lastI, i); j <= Math.max(lastI, i); j++) one(j);
    lastI = i;
  };
  const pt = S.$("painter");
  pt.addEventListener("pointerdown", (e) => { const c = e.target.closest(".pcell"); if (!c) return; e.preventDefault(); painting = true; lastI = null; set(c); });
  pt.addEventListener("pointermove", (e) => { if (!painting) return; set(document.elementFromPoint(e.clientX, e.clientY)?.closest(".pcell")); });
  window.addEventListener("pointerup", () => { if (painting) { painting = false; lastI = null; save(); paint(); types(); } });
  /* quick fill */
  const times = Array.from({ length: 49 }, (_, i) => `<option value="${i % 48}">${i === 48 ? "4 a.m. (end of day)" : S.clock(i * 30)}</option>`);
  S.$("quick").innerHTML = `<label>From<select id="qf">${times.slice(0, 48).join("")}</select></label><label>to<select id="qt">${times.slice(1).join("")}</select></label>
    <label>Category<select id="qc">${CAT.slice(1).map((c) => `<option value="${c.k}">${c.label}</option>`).join("")}<option value="0">Clear</option></select></label><button class="btn primary" id="qgo" type="button">Fill</button>`;
  S.$("qf").value = "38"; S.$("qt").value = "6"; S.$("qc").value = "1";
  S.$("qgo").addEventListener("click", () => {
    const f = Number(S.$("qf").value), t = Number(S.$("qt").value), k = Number(S.$("qc").value);
    if (t === f) st[st.which].fill(k); else M.fillRange(st[st.which], f, t, k);
    save(); paint(); types();
  });
  S.$("tv").addEventListener("input", () => { st.tv[st.which] = S.$("tv").value; save(); types(); });
  S.$("shop").addEventListener("change", () => { st.shop[st.which] = S.$("shop").checked; save(); types(); });
  S.$("copy").addEventListener("click", () => { st.sat = st.wk.slice(); st.tv.sat = st.tv.wk; st.shop.sat = st.shop.wk; st.which = "sat"; whichSeg(); save(); paint(); types(); });
  S.$("clear").addEventListener("click", () => { st[st.which] = M.blank(); save(); paint(); types(); });
  S.$("dl").addEventListener("click", () => {
    const rows = Array.from({ length: 48 }, (_, i) => ({ time: `${half(i)}-${half(i + 1)}`, weekday: CAT[st.wk[i]] ? CAT[st.wk[i]].label : "", saturday: CAT[st.sat[i]] ? CAT[st.sat[i]].label : "" }));
    S.download("my_atus_diary.csv", rows);
  });
  function hours() {
    const h = hrsOf(st.which);
    S.bars(S.$("hours"), CAT.slice(1).map((c) => ({ label: c.label, v: h[c.k], color: c.c, text: `${S.fmt(h[c.k], 1)} h` })).concat([{ label: "Not filled in", v: h[0], color: "#d7dde1", text: `${S.fmt(h[0], 1)} h` }]), { lab: 175, rh: 22, title: "Your hours", zoom: false });
  }

  /* ---------- 3. kind of day (latent profile model) ---------- */
  const par = { cp: [], p: [], mu: [], s2: [] };
  MOD.forEach((r) => { const v = P.map((p) => r[`LPAM${p.k}`]); if (r.par === "cp") par.cp = v; else par[r.par][r.item - 1] = v; });
  /* eight categories -> sleep, pcare, work, educ, hh, care, shop, eat, tv, leis, trav */
  function items(w) {
    const h = hrsOf(w), tv = Math.min(Math.max(0, Number(st.tv[w]) || 0), h[7]), shop = st.shop[w] ? Math.min(h[5], Math.max(0.25, 0.2 * h[5])) : 0;
    return [h[1], 0.42 * h[2], h[3], h[4], Math.max(0, h[5] - shop), h[6], shop, 0.58 * h[2], tv, h[7] - tv, h[8]];
  }
  function post(hrs) {
    const L = P.map((p, k) => {
      let l = Math.log(par.cp[k]);
      hrs.forEach((h, d) => {
        const pr = Math.min(Math.max(par.p[d][k], 1e-9), 1 - 1e-9);
        if (h > 0) { const y = Math.log(h * 60), mu = par.mu[d][k], s2 = par.s2[d][k]; l += Math.log(pr) - 0.5 * Math.log(2 * Math.PI * s2) - (y - mu) ** 2 / (2 * s2); } else l += Math.log(1 - pr);
      });
      return l;
    });
    const mx = Math.max(...L), e = L.map((l) => Math.exp(l - mx)), s = e.reduce((t, v) => t + v, 0);
    return e.map((v) => v / s);
  }
  function types() {
    S.$("types").innerHTML = [["wk", "Your weekday"], ["sat", "Your Saturday"]].map(([w, t]) => {
      const n = st[w].filter((v) => v).length / 2;
      if (n < 16) return `<div class="panel"><h3>${t}</h3><p class="cap">Fill in at least 16 of the 24 hours to see which kind of day it is (${S.fmt(n, 1)} so far).</p></div>`;
      const pp = post(items(w)), o = P.map((p, i) => ({ p, v: pp[i] })).sort((a, b) => b.v - a.v), top = o[0];
      return `<div class="panel" style="border-top:5px solid ${top.p.c}"><h3>${t} looks most like</h3>
        <p style="font-size:17px"><span class="num" style="--c:${top.p.c}">${top.p.k}</span><b>${S.esc(top.p.name)}</b> <span class="cap">(${S.fmt(100 * top.v, 0)}% probability)</span></p>
        <p>${S.esc(top.p.plain)} About ${S.fmt(PR[top.p.k - 1].share, 0)}% of American days are like this. <a href="days.html?p=${top.p.k}">See this kind of day</a>.</p>
        ${o.filter((x) => x.v >= 0.01).slice(0, 4).map((x) => `<div style="display:grid;grid-template-columns:190px 1fr 42px;gap:6px;align-items:center;font-size:12.5px;margin:3px 0"><span><span class="num" style="--c:${x.p.c}">${x.p.k}</span>${S.esc(x.p.short)}</span><div class="meter"><i style="width:${100 * x.v}%;background:${x.p.c}"></i></div><span style="text-align:right">${S.fmt(100 * x.v, 0)}%</span></div>`).join("")}
        ${n < 23 ? `<p class="cap">${S.fmt(24 - n, 1)} hours are not filled in, so this is rougher than it could be.</p>` : ""}</div>`;
    }).join("");
    feel();
  }

  /* ---------- 4. how days like yours felt (Well-Being Module) ---------- */
  const MS = [{ o: "happy", label: "Happy", up: true }, { o: "stress", label: "Stressed", up: false }, { o: "meaning", label: "Meaningful", up: true }];
  const est = (src, gvar, level, o) => WE.find((r) => r.src === src && r.gvar === gvar && String(r.level) === String(level) && r.outcome === o);
  const kind = (k, o) => WK.find((r) => Number(r.k) === k && r.outcome === o);
  /* rated activity groups (tb acat) for each painted item; groups with several codes are pooled by the number of rated episodes */
  /* shop pools shopping (10) with services and appointments (11), as the "Housework and errands" brush describes */
  const ACT = { work: [1], educ: [9], hh: [4, 5, 6], care: [7, 8], shop: [10, 11], eat: [12], tv: [14], leis: [13, 15, 16, 17, 18, 19, 20], trav: [2, 3] };
  /* pooled rating and its SE (groups treated as independent) */
  const actStat = (key, o) => {
    let s = 0, w = 0, v = 0;
    const rs = ACT[key].map((a) => est("tb", "acat", a, o)).filter(Boolean);
    rs.forEach((r) => { s += r.est * r.n; w += r.n; });
    rs.forEach((r) => { v += (r.n / w) ** 2 * r.se ** 2; });
    return w ? { v: s / w, se: Math.sqrt(v) } : null;
  };
  const actRate = (key, o) => { const a = actStat(key, o); return a ? a.v : null; };
  const AGES = [[15, 17], [18, 24], [25, 34], [35, 44], [45, 54], [55, 64], [65, 74], [75, 200]];
  const ageGrp = () => {
    const a = Number(st.me.age);
    if (!a || a < 15) return null;
    const i = AGES.findIndex(([lo, hi]) => a >= lo && a <= hi);
    return i < 0 ? null : { level: i + 1, label: i === 7 ? "75+" : `${AGES[i][0]}–${AGES[i][1]}` };
  };
  const f2 = (v) => S.fmt(v, 2);
  /* plain verdict: a gap beyond the 95% margin of error (and at least 0.05 points) */
  const verdict = (v, se, ref, up) => {
    if (Math.abs(v - ref) <= 1.96 * se || Math.abs(v - ref) < 0.05) return `<span style="color:var(--muted);white-space:nowrap">about average</span>`;
    const better = up ? v > ref : v < ref;
    return `<b style="color:${better ? "#2a7a3b" : "#a3402e"};white-space:nowrap">${v > ref ? "higher" : "lower"}</b>`;
  };
  const NAME = { work: "work", educ: "school", hh: "housework", care: "caring for others", shop: "shopping and errands", eat: "eating and drinking", tv: "TV", leis: "other free time", trav: "travel" };
  const KEYS = ["sleep", "pcare", "work", "educ", "hh", "care", "shop", "eat", "tv", "leis", "trav"];
  function feel() {
    const ag = ageGrp();
    S.$("feel").innerHTML = [["wk", "Your weekday"], ["sat", "Your Saturday"]].map(([w, t]) => {
      const n = st[w].filter((v) => v).length / 2;
      if (n < 16) return `<div class="panel"><h3>${t}</h3><p class="cap">Fill in at least 16 of the 24 hours to see how days like this felt.</p></div>`;
      const it = items(w), pp = post(it), top = P.map((p, i) => ({ p, v: pp[i] })).sort((a, b) => b.v - a.v)[0].p;
      /* A. people whose whole day was this kind */
      const rowsA = MS.map((m) => {
        const r = kind(top.k, m.o), all = est("pd", "all", 1, m.o), pg = ag && est("pd", "age8", ag.level, m.o);
        return `<tr><td>${m.label}</td><td class="n"><b>${f2(r.est)}</b></td><td class="n">${f2(all.est)}</td>${ag ? `<td class="n">${pg ? f2(pg.est) : "n/a"}</td>` : ""}<td>${verdict(r.est, Math.hypot(r.se, all.se), all.est, m.up)}</td></tr>`;
      }).join("");
      /* B. the student's own mix of waking activities, hour for hour */
      const hrs = {};
      KEYS.forEach((k, i) => { if (ACT[k] && it[i] > 0) hrs[k] = it[i]; });
      const tot = Object.values(hrs).reduce((a, b) => a + b, 0);
      let rowsB = "", hiLo = "";
      if (tot >= 2) {
        rowsB = MS.map((m) => {
          const mine = Object.entries(hrs).reduce((s, [k, h]) => s + h * actRate(k, m.o), 0) / tot, all = est("tb", "all", 1, m.o);
          /* SE of the hour-weighted mix (activity groups treated as independent), combined with the national SE */
          const mse = Math.sqrt(Object.entries(hrs).reduce((s, [k, h]) => s + (h / tot) ** 2 * actStat(k, m.o).se ** 2, 0));
          return `<tr><td>${m.label}</td><td class="n"><b>${f2(mine)}</b></td><td class="n">${f2(all.est)}</td><td>${verdict(mine, Math.hypot(mse, all.se), all.est, m.up)}</td></tr>`;
        }).join("");
        const rk = Object.keys(hrs).filter((k) => hrs[k] >= 0.5).map((k) => ({ k, v: actRate(k, "happy") })).sort((a, b) => b.v - a.v);
        if (rk.length > 1) hiLo = `<p class="cap">Of the things you spend at least half an hour on, people rated <b>${NAME[rk[0].k]}</b> happiest (${f2(rk[0].v)}) and <b>${NAME[rk[rk.length - 1].k]}</b> least happy (${f2(rk[rk.length - 1].v)}).</p>`;
      }
      return `<div class="panel" style="border-top:5px solid ${top.c}"><h3>${t}</h3>
        <p><b>People whose day looked like yours.</b> Americans whose whole day was <span class="num" style="--c:${top.c}">${top.k}</span><b>${S.esc(top.name)}</b> rated moments of that day like this (0 = not at all, 6 = very):</p>
        <table class="t"><thead><tr><th>Feeling</th><th class="n">Days like yours</th><th class="n">All days</th>${ag ? `<th class="n">Age ${ag.label}</th>` : ""}<th></th></tr></thead><tbody>${rowsA}</tbody></table>
        ${rowsB ? `<p style="margin-top:14px"><b>Your mix of activities.</b> How people rated the activities in the ${S.fmt(tot, 1)} waking hours you painted, weighted by your hours (sleep and grooming were never rated):</p>
        <table class="t"><thead><tr><th>Feeling</th><th class="n">Your mix</th><th class="n">Average hour</th><th></th></tr></thead><tbody>${rowsB}</tbody></table>${hiLo}` : ""}
        ${ag ? "" : `<p class="cap">Type your age in step 1 to add people your age.</p>`}</div>`;
    }).join("");
  }
  S.$("fcap").innerHTML = S.caption("These numbers describe other people's days, not yours. In the Well-Being Module (2010, 2012, 2013 and 2021), each American rated how they felt during three randomly chosen activities of one diary day, from 0 (not at all) to 6 (very). <b>Days like yours</b> averages the ratings of people whose diary day matched your kind of day (each diary counts in proportion to how likely it belongs to that kind). <b>Your mix</b> weights the average rating of each activity by your hours: free time other than TV pools socializing, relaxing, games, reading, arts, sports, religious and volunteer activities as Americans typically mix them, housework pools cleaning, cooking and other chores, errands pool shopping with services and appointments, and travel pools commuting and other trips. <b>Higher</b> or <b>lower</b> means the gap is bigger than the 95% margin of error; green marks the better side (more happiness or meaning, less stress). See the <a href=\"wellbeing.html\">Well-being</a> page for groups, activities and states.");

  S.$("cap").innerHTML = S.caption("Your kind of day is estimated with the latent profile model behind the Kinds of Days page. Meals and personal care, housework and errands, and free time are split into the model's finer groups using your TV hours and errands answer, so the result is a rough guide.");
  save(); paint(); types();
})();
