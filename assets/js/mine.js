/* My day: a student gives a few traits, paints a typical weekday and Saturday in
   eight big categories, and gets a kind of day from the latent profile model.
   The comparison with groups is on Compare your day (compare.js).
   Everything is kept in localStorage; nothing leaves the browser. */
(async () => {
  "use strict";
  const S = window.SEL, M = window.MYDAY, CAT = M.CAT, half = M.half;
  let MOD, PR;
  try { [MOD, PR] = await Promise.all([S.csv("lpa_model"), S.csv("lpa_profiles")]); } catch (e) { S.fail(e); return; }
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
    const h = hrsOf(w), tv = Math.min(Math.max(0, Number(st.tv[w]) || 0), h[7]), shop = st.shop[w] ? Math.max(0.25, 0.2 * h[5]) : 0;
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
  }

  S.$("cap").innerHTML = S.caption("Your kind of day is estimated with the latent profile model behind the Kinds of Days page. Meals and personal care, housework and errands, and free time are split into the model's finer groups using your TV hours and errands answer, so the result is a rough guide.");
  save(); paint(); types();
})();
