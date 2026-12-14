/* About: measure definitions and a browser for the background-variable codebook. */
(async () => {
  "use strict";
  const S = window.SEL;
  let B, T, IX, VA, ST, VD;
  try { [B, T, IX, VA, ST] = await Promise.all([S.base(), S.trends(), S.csv("codebook_index"), S.csv("codebook_values"), S.csv("codebook_stats")]); } catch (e) { S.fail(e); return; }
  try { VD = await S.csv("validation"); } catch (e) { VD = []; }

  /* total diaries */
  const nat = ((T.sleep || {})[1] || {})[1] || {};
  const nd = S.YEARS.reduce((a, y) => a + ((nat[y] || {}).n || 0), 0);
  S.$("ndiary").textContent = `${S.int(nd)} diaries`;

  /* diaries per year (columns) */
  function nyear() {
    const el = S.$("nyear"), W = Math.max(el.clientWidth || 480, 240), H = 150, L = 40, R = 6, T = 8, Bm = 22;
    const ys = S.YEARS.filter((y) => (nat[y] || {}).n), mx = Math.max(...ys.map((y) => nat[y].n));
    const top = Math.ceil(mx / 5000) * 5000, bw = (W - L - R) / ys.length;
    const y = (v) => T + (H - T - Bm) * (1 - v / top);
    let s = `<svg width="${W}" height="${H}" role="img" aria-label="Diaries per year, from ${S.int(nat[ys[0]].n)} in ${ys[0]} to ${S.int(nat[ys[ys.length - 1]].n)} in ${ys[ys.length - 1]}">`;
    for (let v = 0; v <= top; v += 5000) s += `<line class="ax" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="m" x="${L - 5}" y="${y(v) + 4}" font-size="10.5" text-anchor="end">${v / 1000}k</text>`;
    ys.forEach((yr, i) => {
      const n = nat[yr].n, x = L + i * bw;
      s += `<rect x="${x + 1}" y="${y(n)}" width="${Math.max(1, bw - 2)}" height="${y(0) - y(n)}" fill="${yr === 2020 ? "#a7b0b7" : S.NAVY}" data-tip="${yr}: ${S.int(n)} diaries${yr === 2020 ? " (no diaries mid-March to early May)" : ""}"/>`;
      if (i % (W < 400 ? 5 : 2) === 0 || i === ys.length - 1) s += `<text class="m" x="${x + bw / 2}" y="${H - 6}" font-size="10.5" text-anchor="middle">${W < 400 ? `'${String(yr).slice(2)}` : yr}</text>`;
    });
    el.innerHTML = `${s}</svg>`;
  }

  /* validation: our estimate (hours) against the BLS published value */
  const VR = (VD || []).filter((r) => r.weight !== "tufnwgtp");
  const nex = VR.filter((r) => r.exact === 1).length;
  if (VR.length) S.$("vmatch").textContent = `${nex} of ${VR.length} published values match to 0.01 hour`;
  function valid() {
    const el = S.$("valid");
    if (!VR.length) { el.innerHTML = ""; return; }
    const W = Math.max(el.clientWidth || 420, 240), H = Math.min(Math.round(W * 0.62), 270), L = 40, R = 10, T = 10, Bm = 32;
    const mx = Math.ceil(Math.max(...VR.map((r) => Math.max(r.bls, r.est2))));
    const x = (v) => L + (W - L - R) * v / mx, y = (v) => T + (H - T - Bm) * (1 - v / mx);
    let s = `<svg width="${W}" height="${H}" role="img" aria-label="Scatter of ${VR.length} BLS published values against this site's estimates; all lie on the line of equality">`;
    for (let v = 0; v <= mx; v += 2) s += `<line class="ax" x1="${x(v)}" x2="${x(v)}" y1="${T}" y2="${H - Bm}"/><text class="m" x="${x(v)}" y="${H - Bm + 14}" font-size="10.5" text-anchor="middle">${v}</text><line class="ax" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="m" x="${L - 5}" y="${y(v) + 4}" font-size="10.5" text-anchor="end">${v}</text>`;
    s += `<line x1="${x(0)}" y1="${y(0)}" x2="${x(mx)}" y2="${y(mx)}" stroke="${S.GOLD}" stroke-width="2"/>`;
    s += `<text class="m" x="${(L + W - R) / 2}" y="${H - 3}" font-size="11" text-anchor="middle">BLS published (hours per day)</text><text class="m" x="11" y="${(T + H - Bm) / 2}" font-size="11" text-anchor="middle" transform="rotate(-90 11 ${(T + H - Bm) / 2})">This site</text>`;
    VR.forEach((r) => {
      const per = r.period === "maydec" ? `May-Dec ${r.year}` : r.year;
      s += `<circle cx="${x(r.bls)}" cy="${y(r.est2)}" r="${r.exact ? 3.5 : 5}" fill="${r.exact ? S.NAVY : "#c8102e"}" fill-opacity="${r.exact ? 0.55 : 1}" stroke="#fff" stroke-width=".6" data-tip="${S.esc(`${r.label}, ${per}\nBLS ${S.fmt(r.bls, 2)} h · this site ${S.fmt(r.est2, 2)} h${r.exact ? "" : " (rounding boundary)"}`)}"/>`;
    });
    el.innerHTML = `${s}</svg>`;
    S.$("vcap").innerHTML = `Each dot is one published value: ${VR.length} averages for major activities and their subcategories, for ${[...new Set(VR.map((r) => (r.period === "maydec" ? `May-Dec ${r.year}` : r.year)))].join(", ")}. Dots on the gold line match exactly${VR.length > nex ? `; the ${VR.length - nex} red dots differ by 0.01 hour` : ""}. Hover over (or tap) a dot for details.`;
  }
  nyear(); valid();
  S.onResize(() => { nyear(); valid(); });

  /* measures */
  function meas() {
    const q = S.$("mq").value.trim().toLowerCase();
    const rows = B.measures.filter((m) => !q || `${m.label} ${m.def} ${m.domain} ${m.key}`.toLowerCase().includes(q));
    let h = `<table class="t"><tr><th>Measure</th><th>Definition</th><th class="tech">Key</th><th class="n">2025 mean (min/day)</th><th class="n">2025 doing any</th></tr>`;
    let dom = null;
    rows.forEach((m) => {
      if (m.domain !== dom) { dom = m.domain; h += `<tr class="dom"><td colspan="5">${S.esc(dom)}</td></tr>`; }
      const r = (((T[m.key] || {})[1] || {})[1] || {})[2025] || {};
      h += `<tr><td><a href="trends.html?m=${m.key}&dim=all">${S.esc(m.label)}</a></td><td>${S.esc(m.def)}</td><td class="tech"><code>${m.key}</code></td><td class="n">${S.fmt(r.mean, 1)}</td><td class="n">${r.pt == null ? "–" : S.fmt(r.pt, 0) + "%"}</td></tr>`;
    });
    S.$("meas").innerHTML = h + "</table>";
  }
  S.$("mq").addEventListener("input", meas);
  meas();

  /* codebook */
  IX.sort((a, b) => a.order - b.order);
  let cur = S.param("v") || IX[0].var;
  if (!IX.find((r) => r.var === cur)) cur = IX[0].var;
  function list() {
    const q = S.$("cq").value.trim().toLowerCase();
    const rows = IX.filter((r) => !q || `${r.var} ${r.desc} ${r.note}`.toLowerCase().includes(q));
    S.$("cblist").innerHTML = `<table class="t">${rows.map((r) => `<tr data-pick="${r.var}" class="${r.var === cur ? "sel" : ""}"><td><code>${r.var.toUpperCase()}</code><br><span class="cap">${S.esc(r.desc)}</span></td></tr>`).join("")}</table>`;
  }
  S.$("cblist").addEventListener("click", (e) => {
    const tr = e.target.closest("[data-pick]");
    if (!tr) return;
    cur = tr.dataset.pick;
    S.setParams({ v: cur });
    list(); detail();
  });
  S.$("cq").addEventListener("input", list);

  const pct = (v) => (v == null ? "–" : `${S.fmt(v, 1)}%`);
  function detail() {
    const r = IX.find((x) => x.var === cur);
    const miss = [["Not universe or blank (−1)", r.na], ["Refused (−2)", r.nb], ["Don't know (−3)", r.nc], ["System missing", r.nsys]].filter((x) => x[1] > 0);
    let h = `<h3 style="margin-top:0"><code>${r.var.toUpperCase()}</code> · ${S.esc(r.desc)}</h3>`;
    h += `<table class="t" style="max-width:720px">`;
    h += `<tr><td style="width:160px"><b>Years on file</b></td><td>${S.esc(r.years || "")}</td></tr>`;
    h += `<tr><td><b>Who was asked</b></td><td>${S.esc(r.univ || "")}</td></tr>`;
    h += `<tr><td><b>Source</b></td><td>${S.esc(r.source || "")}${r.derived ? " (derived for this project)" : ""}</td></tr>`;
    h += `<tr><td><b>Valid diaries</b></td><td>${S.int(r.nvalid)} (${S.fmt(r.pctvalid, 1)}% of all diaries)${miss.length ? "; " + miss.map((m) => `${m[0]}: ${S.int(m[1])}`).join("; ") : ""}${r.nvary > 0 ? `; "hours vary": ${S.int(r.nvary)}` : ""}</td></tr>`;
    if (r.note) h += `<tr><td><b>Notes</b></td><td>${S.esc(r.note)}</td></tr>`;
    if (r.bnote) h += `<tr class="tech"><td><b>BLS dictionary note</b></td><td>${S.esc(r.bnote)}</td></tr>`;
    h += `</table>`;
    const st = ST.find((x) => x.var === cur);
    if (st) {
      h += `<h4>Distribution (weighted)</h4><table class="t" style="max-width:720px"><tr><th class="n">Mean</th><th class="n">SD</th><th class="n">10th pct</th><th class="n">Median</th><th class="n">90th pct</th><th class="n">Min</th><th class="n">Max</th><th class="n">n</th></tr>`;
      h += `<tr>${[st.mean, st.sd, st.p10, st.p50, st.p90, st.min, st.max].map((v) => `<td class="n">${S.fmt(v, Math.abs(v) < 100 && v % 1 ? 2 : 0)}</td>`).join("")}<td class="n">${S.int(st.n)}</td></tr></table>`;
    }
    const vals = VA.filter((x) => x.var === cur);
    if (vals.length) {
      const top = vals.length > 60 ? vals.slice().sort((a, b) => b.pct_w - a.pct_w).slice(0, 60) : vals;
      h += `<h4>Values${vals.length > 60 ? ` (60 most common of ${vals.length})` : ""}</h4><p class="cap">Weighted percent of valid diaries, pooled and in the first and last year the variable is on file.</p>`;
      h += `<div class="scroll"><table class="t" style="max-width:820px"><tr><th class="n">Code</th><th>Label</th><th class="n">Diaries</th><th class="n">% all years</th><th class="n">% first year</th><th class="n">% last year</th><th class="n">Years</th></tr>`;
      top.forEach((v) => {
        h += `<tr><td class="n">${S.esc(v.code)}</td><td>${S.esc(v.lab || "")}</td><td class="n">${S.int(v.n)}</td><td class="n">${pct(v.pct_w)}</td><td class="n">${pct(v.pct_wf)}</td><td class="n">${pct(v.pct_wl)}</td><td class="n">${v.fy}-${v.ly}</td></tr>`;
      });
      h += `</table></div>`;
    } else if (!st) {
      h += `<p class="cap">Detailed codes (occupation, industry, geography) are not tabulated here; see the BLS dictionaries.</p>`;
    }
    h += `<div class="ctl"><button class="btn" type="button" id="cbdl">Download this variable (CSV)</button></div>`;
    S.$("cbdetail").innerHTML = h;
    S.$("cbdl").onclick = () => S.download(`atus_codebook_${cur}.csv`, vals.length ? vals : st ? [st] : [r]);
  }
  list(); detail();

  S.$("cite").innerHTML = `Social Ecology Lab. ${new Date().getFullYear()}. <i>ATUS Explorer: American Time Use Survey 2003-2025</i>. Iowa State University. ${S.esc(window.location.origin + window.location.pathname.replace(/about\.html$/, ""))}`;
  S.$("cap").innerHTML = S.caption("Codebook descriptions and universes are from the BLS ATUS Interview Data Dictionary and ATUS-CPS Data Dictionary. Distributions use the ATUS final weight (TU20FWGT in 2020).");
})();
