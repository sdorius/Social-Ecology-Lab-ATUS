/* Persona builder: race x sex x income x region x age band, compared with everyone or a second persona. */
(async () => {
  "use strict";
  const S = window.SEL;
  let B, P;
  try { [B, P] = await Promise.all([S.base(), S.csv("persona")]); } catch (e) { S.fail(e); return; }
  const lab = (dim) => Object.fromEntries(B.D[dim].groups.map((g) => [g.g, g.label]));
  const F = [
    { k: "race", label: "Race and Hispanic origin", L: lab("race") },
    { k: "sex", label: "Sex", L: lab("sex") },
    { k: "inc", label: "Family income (quarter within year)", L: lab("inc") },
    { k: "reg", label: "Census region", L: lab("reg") },
    { k: "age", label: "Age", L: { 1: "15-24", 2: "25-64", 3: "65 and older" } },
  ];
  const IDX = {};
  P.forEach((r) => { IDX[[r.per, r.race, r.sex, r.inc, r.reg, r.age].join("|")] = r; });
  const get = (per, p) => IDX[[per, p.race, p.sex, p.inc, p.reg, p.age].join("|")];
  const ANY = { race: 0, sex: 0, inc: 0, reg: 0, age: 0 };
  const parseP = (s) => { const o = { ...ANY }; if (s) s.split(".").forEach((v, i) => { o[F[i].k] = Number(v) || 0; }); return o; };
  const enc = (p) => F.map((f) => p[f.k]).join(".");
  const st = {
    a: S.param("a") ? parseP(S.param("a")) : { race: 3, sex: 2, inc: 1, reg: 3, age: 2 },
    cmp: S.param("cmp") === "b" ? "b" : "all",
    b: S.param("b") ? parseP(S.param("b")) : { race: 2, sex: 2, inc: 4, reg: 0, age: 2 },
    per: ["0", "1", "2"].includes(S.param("per")) ? Number(S.param("per")) : 0,
    mode: S.param("mode") === "pt" ? "pt" : "m",
  };
  const PER = { 0: "2003-2025 (all years)", 1: "2003-2019", 2: "2021-2025" };
  S.options(S.$("per"), Object.entries(PER).map(([v, l]) => ({ v, label: l })), st.per);
  S.shareButton(S.$("share"));

  function filters(el, who) {
    el.innerHTML = F.map((f) => `<label>${f.label}<select data-f="${f.k}" data-who="${who}"><option value="0">Any</option>${Object.entries(f.L).map(([v, l]) => `<option value="${v}"${Number(v) === st[who][f.k] ? " selected" : ""}>${S.esc(l)}</option>`).join("")}</select></label>`).join("");
  }
  document.addEventListener("change", (e) => {
    const s = e.target.closest("select[data-f]");
    if (!s) return;
    st[s.dataset.who][s.dataset.f] = Number(s.value);
    draw();
  });
  S.$("per").addEventListener("change", () => { st.per = Number(S.$("per").value); draw(); });
  S.seg(S.$("cmp"), [{ v: "all", label: "Everyone" }, { v: "b", label: "Persona B" }], st.cmp, (v) => { st.cmp = v; S.$("fb").hidden = v !== "b"; draw(); });
  S.seg(S.$("mode"), [{ v: "m", label: "Minutes per day" }, { v: "pt", label: "% doing it" }], st.mode, (v) => { st.mode = v; draw(); });
  S.$("rand").addEventListener("click", () => {
    for (let tries = 0; tries < 50; tries++) {
      const p = {};
      F.forEach((f) => { const ks = Object.keys(f.L).map(Number); p[f.k] = Math.random() < 0.25 ? 0 : ks[Math.floor(Math.random() * ks.length)]; });
      const r = get(st.per, p);
      if (r && r.n >= 100) { st.a = p; break; }
    }
    filters(S.$("fa"), "a");
    draw();
  });
  S.$("swap").addEventListener("click", () => {
    if (st.cmp !== "b") return;
    [st.a, st.b] = [st.b, st.a];
    filters(S.$("fa"), "a"); filters(S.$("fb"), "b");
    draw();
  });

  /* plain-language name of a persona */
  function describe(p) {
    const race = p.race ? F[0].L[p.race].replace(", non-Hispanic", "") : "";
    const sex = p.sex === 1 ? "men" : p.sex === 2 ? "women" : "people";
    const age = p.age === 1 ? "aged 15-24" : p.age === 2 ? "aged 25-64" : p.age === 3 ? "aged 65+" : "";
    const inc = p.inc ? `in the ${F[2].L[p.inc].toLowerCase()} of family income` : "";
    const reg = p.reg ? `in the ${F[3].L[p.reg]}` : "";
    const head = `${race ? `${race} ` : ""}${sex}`;
    const out = [head, age, inc, reg].filter(Boolean).join(" ");
    return p.race || p.sex || p.age || p.inc || p.reg ? out.charAt(0).toUpperCase() + out.slice(1) : "Everyone aged 15+";
  }
  function badge(r) {
    if (!r) return `<span class="tag a">No diaries</span>`;
    if (r.n < 30) return `<span class="tag a">Too few diaries (${r.n})</span>`;
    if (r.n < 100) return `<span class="tag i">Use with caution: ${r.n} diaries</span>`;
    return `<span class="tag b">${S.int(r.n)} diaries</span>`;
  }
  function card(el, p, r, title) {
    el.innerHTML = `<span class="eyebrow">${title}</span><h3>${S.esc(describe(p))}</h3><div>${badge(r)}</div>${r && r.n >= 30 ? `<p class="cap">Sleep ${S.hm(r.m_sleep)} · Work ${S.hm(r.m_p_work)} · Leisure ${S.hm(r.m_p_leis)} · TV ${S.hm(r.m_tv)}</p>` : `<p class="cap">Remove a filter or choose all years to get more diaries.</p>`}`;
  }

  let rowsOut = [];
  function draw() {
    S.$("fb").hidden = st.cmp !== "b";
    const A = get(st.per, st.a), Bp = st.cmp === "b" ? st.b : ANY, Bc = get(st.per, Bp);
    const ok = (r) => r && r.n >= 30;
    card(S.$("ca"), st.a, A, "Persona A");
    card(S.$("cb"), Bp, Bc, st.cmp === "b" ? "Persona B" : "Comparison");
    S.$("la").textContent = `A: ${describe(st.a)}`;
    S.$("lb").textContent = `${st.cmp === "b" ? "B" : "Comparison"}: ${describe(Bp)}`;
    const bar = (el, r) => (ok(r) ? S.dayBar(el, S.BLS.map((b) => ({ v: r[`m_${b.key}`], c: b.c, label: B.M[b.key].label, short: b.short }))) : (el.innerHTML = `<p class="cap">Not enough diaries.</p>`));
    bar(S.$("barA"), A); bar(S.$("barB"), Bc);
    S.$("barkey").innerHTML = S.BLS.map((b) => `<span><i style="background:${b.c}"></i>${b.short}</span>`).join("");
    /* activity bars: spotlight activities */
    const keys = B.measures.filter((m) => m.domain === "Spotlight activity").map((m) => m.key);
    const pref = st.mode === "pt" ? "p_" : "m_";
    S.$("atitle").textContent = st.mode === "pt" ? "Percent who did each activity on the diary day" : "Average minutes per day on each activity";
    S.bars(S.$("acts"), keys.map((k) => {
      const v = ok(A) ? A[pref + k] : null, ref = ok(Bc) ? Bc[pref + k] : null;
      return { label: B.M[k].label, v, ref, text: v == null ? "" : st.mode === "pt" ? `${S.fmt(v)}%` : `${S.fmt(v, 0)} min`,
        tip: `${B.M[k].label}\nA: ${v == null ? "n/a" : st.mode === "pt" ? `${S.fmt(v)}%` : S.hm(v)}\nComparison: ${ref == null ? "n/a" : st.mode === "pt" ? `${S.fmt(ref)}%` : S.hm(ref)}` };
    }), { lab: 240, title: "Spotlight activities" });
    /* what stands out: largest standardized differences */
    if (ok(A) && ok(Bc)) {
      const diffs = B.measures.filter((m) => m.domain !== "BLS major category").map((m) => {
        const d = A[`m_${m.key}`] - Bc[`m_${m.key}`], se = Math.sqrt((A[`e_${m.key}`] || 0) ** 2 + (st.cmp === "b" ? (Bc[`e_${m.key}`] || 0) ** 2 : 0));
        return { m, d, z: se > 0 ? d / se : 0, se };
      }).filter((x) => Math.abs(x.z) > 2 && Math.abs(x.d) >= 5).sort((p, q) => Math.abs(q.d) - Math.abs(p.d)).slice(0, 5);
      S.$("stand").innerHTML = diffs.length
        ? `<b>What stands out for persona A:</b><ul style="margin:4px 0 0;padding-left:20px">${diffs.map((x) => `<li>${x.d > 0 ? "More" : "Less"} ${S.esc(S.lc(x.m.label))}: ${S.hm(A[`m_${x.m.key}`])} vs ${S.hm(Bc[`m_${x.m.key}`])} (${x.d > 0 ? "+" : "−"}${S.fmt(Math.abs(x.d), 0)} min a day)<span class="tech"> z = ${S.fmt(x.z, 1)}</span>.</li>`).join("")}</ul><p class="cap" style="margin-top:5px">Differences shown only where they are larger than about twice their standard error and at least 5 minutes. A difference describes the group; it does not say why.</p>`
        : `<b>No large differences.</b> None of the activities differ by more than chance and 5 minutes a day between these two groups.`;
    } else S.$("stand").innerHTML = `<b>Too few diaries</b> to compare. Try removing a filter or choosing 2003-2025.`;
    /* who with */
    const who = ["alone", "family", "friends", "children", "cowork"];
    S.bars(S.$("who"), who.map((k) => ({ label: B.M[k].label, v: ok(A) ? A[`m_${k}`] : null, ref: ok(Bc) ? Bc[`m_${k}`] : null, text: ok(A) ? S.hm(A[`m_${k}`]) : "", tip: `${B.M[k].label}\nA: ${ok(A) ? S.hm(A[`m_${k}`]) : "n/a"}\nComparison: ${ok(Bc) ? S.hm(Bc[`m_${k}`]) : "n/a"}` })), { lab: 200, title: "Who they spend time with" });
    /* kinds of days */
    if (ok(A)) {
      S.$("lpa").innerHTML = S.PROFILES.map((p) => {
        const a = A[`lp${p.k}`], b = ok(Bc) ? Bc[`lp${p.k}`] : null;
        return `<div data-tip="${S.esc(`${p.name}\nA: ${S.fmt(a)}% of days${b != null ? `\nComparison: ${S.fmt(b)}%` : ""}`)}" style="display:grid;grid-template-columns:170px 1fr 44px;gap:6px;align-items:center;font-size:12.5px;margin:3px 0"><span><span class="num" style="--c:${p.c}">${p.k}</span>${S.esc(p.short)}</span><div class="meter" style="position:relative"><i style="width:${Math.min(100, a * 2.5)}%;background:${p.c}"></i>${b != null ? `<b style="position:absolute;top:-2px;left:${Math.min(100, b * 2.5)}%;width:3px;height:14px;background:var(--gold)"></b>` : ""}</div><span style="text-align:right">${S.fmt(a, 0)}%</span></div>`;
      }).join("") + `<p class="cap">Bar scale: full width = 40% of days.</p>`;
    } else S.$("lpa").innerHTML = `<p class="cap">Not enough diaries.</p>`;
    /* table */
    rowsOut = B.measures.map((m) => ({
      domain: m.domain, activity: m.label,
      a_minutes: ok(A) ? A[`m_${m.key}`] : null, a_lo: ok(A) ? Math.round((A[`m_${m.key}`] - 1.96 * A[`e_${m.key}`]) * 10) / 10 : null, a_hi: ok(A) ? Math.round((A[`m_${m.key}`] + 1.96 * A[`e_${m.key}`]) * 10) / 10 : null, a_pct: ok(A) ? A[`p_${m.key}`] : null,
      b_minutes: ok(Bc) ? Bc[`m_${m.key}`] : null, b_pct: ok(Bc) ? Bc[`p_${m.key}`] : null,
    }));
    S.$("table").innerHTML = `<table class="t"><tr><th>Activity</th><th class="n">A: min/day</th><th class="n">95% interval</th><th class="n">A: % doing</th><th class="n">Comparison: min/day</th><th class="n">Comparison: % doing</th></tr>${rowsOut.map((r, i) => `${i === 0 || rowsOut[i - 1].domain !== r.domain ? `<tr class="dom"><td colspan="6">${S.esc(r.domain)}</td></tr>` : ""}<tr><td>${S.esc(r.activity)}</td><td class="n">${S.fmt(r.a_minutes)}</td><td class="n">${r.a_lo == null ? "" : `${S.fmt(r.a_lo)} to ${S.fmt(r.a_hi)}`}</td><td class="n">${S.fmt(r.a_pct)}</td><td class="n">${S.fmt(r.b_minutes)}</td><td class="n">${S.fmt(r.b_pct)}</td></tr>`).join("")}</table>`;
    S.$("cap").innerHTML = S.caption(`Average minutes per day for everyone in the persona, including people who did not do the activity, ${PER[st.per]}. Race and Hispanic origin: Hispanic of any race, then non-Hispanic single races. Income quarters are positions in each year's family income distribution (CPS brackets). Intervals are approximate (design-effect adjusted). Personas describe averages for groups; no individual's day looks like the average.`);
    S.setParams({ a: enc(st.a), cmp: st.cmp === "b" ? "b" : null, b: st.cmp === "b" ? enc(st.b) : null, per: st.per || null, mode: st.mode === "pt" ? "pt" : null });
  }
  S.$("dl").addEventListener("click", () => S.download("atus_persona.csv", rowsOut.map((r) => ({ persona_a: describe(st.a), comparison: describe(st.cmp === "b" ? st.b : ANY), period: PER[st.per], ...r }))));
  filters(S.$("fa"), "a");
  filters(S.$("fb"), "b");
  draw();
  S.onResize(draw);
})();
