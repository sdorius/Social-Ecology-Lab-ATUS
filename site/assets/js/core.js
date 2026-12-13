/* ATUS Explorer: shared data loading, formatting and drawing.
   Pages read only the aggregate CSV files in assets/data, written by
   code/15_dashboard_data.do. Charts are plain SVG, so the site needs no libraries. */
window.SEL = (() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const fmt = (v, d = 1) => (v == null || Number.isNaN(v) ? "n/a" : Number(v).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }));
  const int = (v) => (v == null ? "n/a" : Math.round(v).toLocaleString("en-US"));
  /* minutes as "2 h 05 min" or "45 min" */
  const hm = (m) => {
    if (m == null || Number.isNaN(m)) return "n/a";
    const t = Math.round(m), h = Math.floor(t / 60), r = t % 60;
    return h ? `${h} h ${String(r).padStart(2, "0")} min` : `${r} min`;
  };
  const SOURCE = "BLS American Time Use Survey (ATUS) 2003-2025 multi-year public-use files; Social Ecology Lab calculations.";
  const lc = (s) => String(s).toLowerCase().replace(/\btv\b/g, "TV").replace(/\bbls\b/g, "BLS");
  const caption = (notes, source = SOURCE) => `<b>NOTES:</b> ${notes} <b>SOURCE:</b> ${source}`;

  /* ---------- data ---------- */
  const TEXT = new Set(["key", "label", "domain", "def", "dim", "dlab", "glab", "name", "par", "var", "desc", "univ", "note", "bnote", "lab", "source", "years", "kind", "ctlab", "type"]);
  function parseCSV(text) {
    const rows = [];
    let row = [], f = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c;
      } else if (c === '"') q = true;
      else if (c === ",") { row.push(f); f = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(f); rows.push(row); row = []; f = "";
      } else f += c;
    }
    if (f.length || row.length) { row.push(f); rows.push(row); }
    const head = rows.shift().map((h) => h.trim());
    const num = /^-?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i;
    return rows.filter((r) => r.length > 1 || r[0] !== "").map((r) => {
      const o = {};
      head.forEach((h, j) => {
        const v = r[j] == null ? "" : r[j];
        if (TEXT.has(h)) o[h] = v;
        else if (v === "" || v === ".") o[h] = null;
        else o[h] = num.test(v.trim()) ? Number(v) : v;
      });
      return o;
    });
  }
  const cache = {};
  function csv(name) {
    if (!cache[name]) {
      cache[name] = fetch(`assets/data/${name}.csv`).then((r) => {
        if (!r.ok) throw new Error(`${name}.csv: ${r.status}`);
        return r.text();
      }).then(parseCSV);
    }
    return cache[name];
  }
  function fail(err) {
    const box = document.querySelector(".sel");
    if (box) box.insertAdjacentHTML("afterbegin", `<div class="err"><b>The data could not be loaded.</b> Open this site through a web server (for example <code>quarto preview</code>), not as a file. (${esc(err.message)})</div>`);
    console.error(err);
  }

  /* measures, dimensions and the trend index: T[key][did][g][t] */
  async function base() {
    const [measures, dims] = await Promise.all([csv("measures"), csv("dims")]);
    const M = {};
    measures.forEach((m) => { M[m.key] = m; });
    const D = {};
    dims.forEach((r) => {
      if (!D[r.dim]) D[r.dim] = { did: r.did, dim: r.dim, label: r.dlab, groups: [] };
      D[r.dim].groups.push({ g: r.g, label: r.dim === "state" ? (STATES[r.g] || {}).name || `State ${r.g}` : r.glab });
    });
    /* menus list dimensions in this order: low/middle/high income sits right after income quarters */
    const keys = Object.keys(D).filter((k) => k !== "inc3"), at = keys.indexOf("inc");
    if (D.inc3 && at >= 0) keys.splice(at + 1, 0, "inc3");
    else if (D.inc3) keys.push("inc3");
    const DD = {};
    keys.forEach((k) => { DD[k] = D[k]; });
    return { measures, M, D: DD };
  }
  async function trends() {
    const rows = await csv("trends");
    const T = {};
    rows.forEach((r) => {
      ((((T[r.key] = T[r.key] || {})[r.did] = T[r.key][r.did] || {})[r.g] = T[r.key][r.did][r.g] || {}))[r.t] = r;
    });
    return T;
  }
  const PERIODS = { 9000: "2003-2025 (all years)", 9001: "2003-2019 (before the pandemic)", 9002: "2021-2025 (after 2020)" };
  const YEARS = Array.from({ length: 23 }, (_, i) => 2003 + i);

  /* value of a trend cell under a display mode */
  const MODES = {
    mean: { label: "Average minutes per day (everyone)", short: "min/day", get: (r) => r && r.mean, se: (r) => r && r.se, unit: "min" },
    pt: { label: "Percent who did it on the diary day", short: "% doing", get: (r) => r && r.pt, se: (r) => r && r.pt_se, unit: "%" },
    doers: { label: "Average minutes among those who did it", short: "min/doer", get: (r) => (r && r.pt > 0.5 ? r.mean / (r.pt / 100) : null), se: () => null, unit: "min" },
  };
  const valText = (v, unit) => (v == null ? "n/a" : unit === "%" ? `${fmt(v)}%` : `${fmt(v, 0)} min (${hm(v)})`);

  /* ---------- palettes ---------- */
  const NAVY = "#243f60", GOLD = "#c4a447";
  const SERIES = ["#243f60", "#c4a447", "#3b8273", "#9c4a33", "#6e5a99", "#7f9cbf", "#d9894e", "#637f2a", "#8a939a", "#a06382", "#3d7fb0", "#a9862a"];
  const CIVIDIS = ["#fbe9a8", "#d8c56d", "#a49c76", "#6a7184", "#2f4a74", "#00224e"];
  const DIVERGE = ["#2d6187", "#7fa6c5", "#d4dde4", "#f1f1f1", "#ecd3c6", "#c98a6c", "#9c4a33"];
  /* the 12 activity groups used by the daily rhythm and the day profiles */
  const ACTS = [
    { k: 1, key: "sleep", ltr: "S", label: "Sleep", c: "#243f60" },
    { k: 2, key: "pcare", ltr: "P", label: "Personal care", c: "#7f9cbf" },
    { k: 3, key: "eat", ltr: "E", label: "Eating and drinking", c: "#c4a447" },
    { k: 4, key: "work", ltr: "W", label: "Work", c: "#9c4a33" },
    { k: 5, key: "educ", ltr: "D", label: "Education", c: "#6e5a99" },
    { k: 6, key: "hh", ltr: "H", label: "Household work", c: "#3b8273" },
    { k: 7, key: "care", ltr: "C", label: "Caring for others", c: "#d9894e" },
    { k: 8, key: "shop", ltr: "B", label: "Shopping and services", c: "#a7b0b7" },
    { k: 9, key: "tv", ltr: "T", label: "TV", c: "#637f2a" },
    { k: 10, key: "leis", ltr: "L", label: "Other leisure and sports", c: "#b9cf7a" },
    { k: 11, key: "trav", ltr: "R", label: "Travel", c: "#4a5058" },
    { k: 12, key: "other", ltr: "O", label: "Other (religious, volunteer, phone)", c: "#e3dccb" },
  ];
  /* true when white text reads better than dark ink on this background (WCAG contrast) */
  const dark = (hex) => {
    const n = parseInt(String(hex).slice(1), 16), ch = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    const L = 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
    return 1.05 / (L + 0.05) >= (L + 0.05) / 0.0805;
  };
  /* BLS published major categories (sum to 24 hours in every diary) */
  const BLS = [
    { key: "p_pcare", short: "Personal care", c: "#243f60" },
    { key: "p_eat", short: "Eating", c: "#c4a447" },
    { key: "p_work", short: "Work", c: "#9c4a33" },
    { key: "p_educ", short: "Education", c: "#6e5a99" },
    { key: "p_hh", short: "Household", c: "#3b8273" },
    { key: "p_cchh", short: "Care: household", c: "#d9894e" },
    { key: "p_ccnhh", short: "Care: others", c: "#e8b48a" },
    { key: "p_shop", short: "Shopping", c: "#a7b0b7" },
    { key: "p_leis", short: "Leisure and sports", c: "#637f2a" },
    { key: "p_civic", short: "Civic and religious", c: "#a06382" },
    { key: "p_phone", short: "Phone, mail", c: "#7f9cbf" },
    { key: "p_other", short: "Other", c: "#d8d2c4" },
  ];
  /* the nine day profiles (12_lpa.do, K = 9) */
  const PROFILES = [
    { k: 1, name: "Full work day, out and about", short: "Work day, out and about", c: "#243f60",
      plain: "A long work day with a commute, errands and short sleep. Almost all weekdays of employed people." },
    { k: 2, name: "Household and errands day", short: "Household and errands", c: "#3b8273",
      plain: "No paid work for most: housework, caring for family, shopping and driving around. Two-thirds women." },
    { k: 3, name: "Work-focused day", short: "Work-focused", c: "#9c4a33",
      plain: "The longest work day, with little else outside work: almost no shopping and little travel. More often men." },
    { k: 4, name: "Leisure-centered day", short: "Leisure-centered", c: "#c4a447",
      plain: "Six hours of leisure other than TV: friends, exercise, games, hobbies, the computer. Many weekends." },
    { k: 5, name: "TV day with outings", short: "TV with outings", c: "#637f2a",
      plain: "Over five hours of TV and long sleep, but most of these days still include a trip out to shop." },
    { k: 6, name: "Housework day at home", short: "Housework at home", c: "#d9894e",
      plain: "Five hours of housework and usually no trip out of the house. Older and mostly women." },
    { k: 7, name: "TV day at home", short: "TV at home", c: "#6e5a99",
      plain: "Nearly seven hours of TV, ten hours of sleep and almost no travel. The profile most tied to disability, low income and older age." },
    { k: 8, name: "Partial work day", short: "Partial work day", c: "#7f9cbf",
      plain: "About half a work day mixed with everything else and the most travel: part-time, shift and split days." },
    { k: 9, name: "School day", short: "School day", c: "#a06382",
      plain: "Seven and a half hours of school or study. Mostly students aged 15-24 living with their parents." },
  ];

  /* ---------- states (FIPS, abbreviation, name, tile position) ---------- */
  const ST = [
    [1, "AL", "Alabama", 7, 6], [2, "AK", "Alaska", 0, 0], [4, "AZ", "Arizona", 5, 2], [5, "AR", "Arkansas", 5, 5], [6, "CA", "California", 4, 1],
    [8, "CO", "Colorado", 4, 3], [9, "CT", "Connecticut", 3, 10], [10, "DE", "Delaware", 4, 10], [11, "DC", "District of Columbia", 4, 9], [12, "FL", "Florida", 7, 9],
    [13, "GA", "Georgia", 6, 8], [15, "HI", "Hawaii", 7, 0], [16, "ID", "Idaho", 2, 2], [17, "IL", "Illinois", 2, 6], [18, "IN", "Indiana", 3, 6],
    [19, "IA", "Iowa", 3, 5], [20, "KS", "Kansas", 5, 4], [21, "KY", "Kentucky", 4, 6], [22, "LA", "Louisiana", 6, 5], [23, "ME", "Maine", 0, 11],
    [24, "MD", "Maryland", 4, 8], [25, "MA", "Massachusetts", 2, 10], [26, "MI", "Michigan", 2, 7], [27, "MN", "Minnesota", 2, 5], [28, "MS", "Mississippi", 6, 6],
    [29, "MO", "Missouri", 4, 5], [30, "MT", "Montana", 2, 3], [31, "NE", "Nebraska", 4, 4], [32, "NV", "Nevada", 3, 2], [33, "NH", "New Hampshire", 1, 11],
    [34, "NJ", "New Jersey", 3, 9], [35, "NM", "New Mexico", 5, 3], [36, "NY", "New York", 2, 9], [37, "NC", "North Carolina", 5, 7], [38, "ND", "North Dakota", 2, 4],
    [39, "OH", "Ohio", 3, 7], [40, "OK", "Oklahoma", 6, 4], [41, "OR", "Oregon", 3, 1], [42, "PA", "Pennsylvania", 3, 8], [44, "RI", "Rhode Island", 3, 11],
    [45, "SC", "South Carolina", 5, 8], [46, "SD", "South Dakota", 3, 4], [47, "TN", "Tennessee", 5, 6], [48, "TX", "Texas", 7, 4], [49, "UT", "Utah", 4, 2],
    [50, "VT", "Vermont", 1, 10], [51, "VA", "Virginia", 4, 7], [53, "WA", "Washington", 2, 1], [54, "WV", "West Virginia", 4, 7.0001], [55, "WI", "Wisconsin", 2, 6.0001],
    [56, "WY", "Wyoming", 3, 3],
  ];
  const STATES = {};
  ST.forEach(([f, a, n, r, c]) => { STATES[f] = { fips: f, abbr: a, name: n, r, c }; });
  /* a standard 8 x 12 tile layout */
  const GRID = {
    AK: [0, 0], ME: [0, 11], VT: [1, 10], NH: [1, 11], WA: [2, 1], ID: [2, 2], MT: [2, 3], ND: [2, 4], MN: [2, 5], WI: [2, 6], MI: [2, 8], NY: [2, 9], MA: [2, 10],
    OR: [3, 1], NV: [3, 2], WY: [3, 3], SD: [3, 4], IA: [3, 5], IL: [3, 6], IN: [3, 7], OH: [3, 8], PA: [3, 9], NJ: [3, 10], CT: [3, 11],
    CA: [4, 1], UT: [4, 2], CO: [4, 3], NE: [4, 4], MO: [4, 5], KY: [4, 6], WV: [4, 7], VA: [4, 8], MD: [4, 9], DE: [4, 10], RI: [4, 11],
    AZ: [5, 2], NM: [5, 3], KS: [5, 4], AR: [5, 5], TN: [5, 6], NC: [5, 7], SC: [5, 8], DC: [5, 9],
    OK: [6, 4], LA: [6, 5], MS: [6, 6], AL: [6, 7], GA: [6, 8], HI: [7, 0], TX: [7, 4], FL: [7, 9],
  };
  Object.values(STATES).forEach((s) => { [s.r, s.c] = GRID[s.abbr]; });

  /* ---------- scales ---------- */
  function niceStep(span, target = 5) {
    const raw = span / target, p = 10 ** Math.floor(Math.log10(raw || 1)), n = raw / p;
    return (n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10) * p;
  }
  function niceRange(lo, hi, zero = true) {
    if (zero) lo = Math.min(0, lo);
    if (hi === lo) hi = lo + 1;
    const st = niceStep(hi - lo);
    return { lo: Math.floor(lo / st) * st, hi: Math.ceil(hi / st) * st, st };
  }
  function binColor(v, lo, hi, pal = CIVIDIS) {
    if (v == null) return "#e6e9ec";
    const i = Math.max(0, Math.min(pal.length - 1, Math.floor(((v - lo) / ((hi - lo) || 1)) * pal.length)));
    return pal[i];
  }
  function divColor(v, m) {
    if (v == null) return "#e6e9ec";
    const z = Math.max(-1, Math.min(1, v / (m || 1)));
    return DIVERGE[Math.round((z + 1) / 2 * (DIVERGE.length - 1))];
  }

  /* ---------- the numbers behind a chart ---------- */
  /* A collapsible table under each chart, for screen readers and for anyone who wants exact values.
     head: column names; rows: arrays of cell text. Stays open across redraws. */
  function dtable(el, head, rows, label) {
    if (!rows || !rows.length) return "";
    const open = el.querySelector(":scope > details.dtable")?.open ? " open" : "";
    return `<details class="dtable"${open}><summary>Show the numbers<span class="sr-only">: ${esc(label || "chart")}</span></summary><div class="scroll"><table class="t"><caption class="sr-only">${esc(label || "Values shown in the chart")}</caption><thead><tr>${head.map((h, i) => `<th${i ? ' class="n"' : ""} scope="col">${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => (i ? `<td class="n">${esc(c == null || c === "" ? "–" : c)}</td>` : `<th scope="row">${esc(c)}</th>`)).join("")}</tr>`).join("")}</tbody></table></div></details>`;
  }
  /* "How to read this chart": a folded note (details.howto in the page) whose worked example the page refills as the view changes */
  function howto(id, html) { const d = $(id); if (d) { d.hidden = !html; d.querySelector(".howto-body").innerHTML = html || ""; } }
  /* key takeaway box: one or two sentences worked out from the data; hidden when empty */
  function takeaway(id, html) { const d = $(id); if (d) { d.hidden = !html; d.innerHTML = html ? `<span class="tk-lead">Key takeaway</span><span>${html}</span>` : ""; } }
  const ci = (p, d = 1) => (p.lo != null && p.hi != null ? `${fmt(p.y, d)} (${fmt(p.lo, d)} to ${fmt(p.hi, d)})` : fmt(p.y, d));

  /* ---------- line chart with interval bands ---------- */
  /* series: [{name, color, pts: [{x, y, lo, hi, tip}] }]; opts: {ylab, unit, breakAt, xs} */
  function lineChart(el, series, opts = {}) {
    const W = Math.max(el.clientWidth || 640, 300), H = opts.h || 330, L = 54, R = 16, T = 14, B = 34;
    const xs = opts.xs || YEARS;
    const vals = [];
    series.forEach((s) => s.pts.forEach((p) => { if (p.y != null) { vals.push(p.y); if (p.lo != null) vals.push(p.lo, p.hi); } }));
    if (!vals.length) { el.innerHTML = `<p class="cap">No estimates for this choice.</p>`; return; }
    const zoom = isZoom() && opts.zoom !== false;
    const rg = zoom ? zoomRange(Math.min(...vals), Math.max(...vals)) : niceRange(Math.min(...vals), Math.max(...vals), opts.zero !== false);
    const x = (v) => L + (W - L - R) * (v - xs[0]) / (xs[xs.length - 1] - xs[0]);
    const y = (v) => T + (H - T - B) * (1 - (v - rg.lo) / (rg.hi - rg.lo));
    let s = `<svg width="${W}" height="${H}" role="img" aria-label="${esc(opts.title || "Line chart")}">`;
    if (opts.breakAt) {
      const b = opts.breakAt;
      s += `<rect x="${x(b - 0.5)}" y="${T}" width="${x(b + 0.5) - x(b - 0.5)}" height="${H - T - B}" fill="#f1f3f5"/>`;
      s += `<text class="m" x="${x(b)}" y="${T + 11}" font-size="10" text-anchor="middle">2020</text>`;
    }
    for (let v = rg.lo; v <= rg.hi + 1e-9; v += rg.st) {
      s += `<line class="ax" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="m" x="${L - 6}" y="${y(v) + 4}" font-size="11" text-anchor="end">${fmt(v, rg.st < 0.1 - 1e-9 ? 2 : rg.st < 1 ? 1 : 0)}</text>`;
    }
    const xf = opts.xfmt || ((v) => v);
    (opts.xticks || xs.filter((v) => !(xs.length > 12 && v % 2 === 0 && v !== xs[xs.length - 1]))).forEach((v) => {
      s += `<text class="m" x="${x(v)}" y="${H - 12}" font-size="11" text-anchor="middle">${xf(v)}</text>`;
    });
    if (opts.ylab) s += `<text class="m" x="12" y="${T + (H - T - B) / 2}" font-size="11" text-anchor="middle" transform="rotate(-90 12 ${T + (H - T - B) / 2})">${esc(opts.ylab)}</text>`;
    series.forEach((se) => {
      const band = se.pts.filter((p) => p.lo != null && p.y != null);
      if (band.length > 1 && opts.bands !== false) {
        /* break the band where a year is missing */
        let seg = [];
        const flush = () => {
          if (seg.length > 1) s += `<path d="M${seg.map((p) => `${x(p.x)},${y(p.hi)}`).join("L")}L${seg.slice().reverse().map((p) => `${x(p.x)},${y(p.lo)}`).join("L")}Z" fill="${se.color}" opacity=".14"/>`;
          seg = [];
        };
        band.forEach((p, i) => { if (i && p.x - band[i - 1].x > 1) flush(); seg.push(p); });
        flush();
      }
      let d = "", prev = null;
      se.pts.forEach((p) => {
        if (p.y == null) { prev = null; return; }
        d += `${prev == null || p.x - prev > 1 ? "M" : "L"}${x(p.x)},${y(p.y)}`;
        prev = p.x;
      });
      s += `<path d="${d}" fill="none" stroke="${se.color}" stroke-width="${se.width || 2.2}" ${se.dash ? 'stroke-dasharray="5 4"' : ""}/>`;
      se.pts.forEach((p) => { if (p.y != null) s += `<circle cx="${x(p.x)}" cy="${y(p.y)}" r="2.6" fill="${se.color}"/>`; });
    });
    /* hover columns */
    xs.forEach((v, i) => {
      const w = (W - L - R) / (xs.length - 1);
      const lines = series.map((se) => { const p = se.pts.find((q) => q.x === v); return p && p.y != null ? `${se.name}: ${p.tip || fmt(p.y)}` : null; }).filter(Boolean);
      if (!lines.length) return;
      const tip = `${opts.tipfmt ? opts.tipfmt(v) : v}${opts.breakAt === v ? " (10 months; no diaries mid-March to early May)" : ""}\n${lines.join("\n")}`;
      s += `<rect x="${x(v) - w / 2}" y="${T}" width="${w}" height="${H - T - B}" fill="transparent" data-tip="${esc(tip)}"/>`;
    });
    if (zoom && rg.lo > 0) s += zoomNote(L + 6, T + 2);
    el.innerHTML = `${s}</svg>${opts.table === false ? "" : dtable(el, [opts.xname || "Year", ...series.map((se) => se.name)], xs.filter((v) => series.some((se) => se.pts.some((p) => p.x === v && p.y != null))).map((v) => [opts.tipfmt ? opts.tipfmt(v) : String(v), ...series.map((se) => { const p = se.pts.find((q) => q.x === v); return p && p.y != null ? ci(p, opts.d == null ? 1 : opts.d) : ""; })]), opts.title)}`;
  }

  /* ---------- ranked dots with intervals ---------- */
  /* rows: [{label, v, lo, hi, color, bold, tip, id}] */
  /* shorten a label to fit a label column of px pixels (12.5px Arial ~ 6.6 px a character); the full label stays in the tooltip */
  const fitLab = (t, px) => { t = String(t == null ? "" : t); const n = Math.max(6, Math.floor((px - 12) / 6.6)); return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t; };
  function dots(el, rows, opts = {}) {
    const W = Math.max(el.clientWidth || 520, 240), lab = W < 600 ? Math.min(opts.lab || 190, Math.round(W * 0.42)) : opts.lab || 190, right = 58, rh = opts.rh || 24, top = 6;
    const H = top + rows.length * rh + 24;
    const vals = rows.flatMap((r) => [r.v, r.lo, r.hi]).filter((v) => v != null);
    if (opts.ref != null) vals.push(opts.ref);
    const zoom = isZoom() && opts.zoom !== false;
    const rg = zoom ? zoomRange(Math.min(...vals), Math.max(...vals)) : niceRange(Math.min(...vals, opts.zero === false ? Infinity : 0), Math.max(...vals), opts.zero !== false);
    const x = (v) => lab + (W - lab - right) * (v - rg.lo) / (rg.hi - rg.lo);
    let s = `<svg width="${W}" height="${H}" role="img" aria-label="${esc(opts.title || "Ranked chart")}">`;
    if (zoom && rg.lo > 0) { s = s.replace(`height="${H}"`, `height="${H + 20}"`); s += zoomNote(lab, H + 2); }
    for (let v = rg.lo; v <= rg.hi + 1e-9; v += rg.st) s += `<line class="ax" x1="${x(v)}" x2="${x(v)}" y1="${top}" y2="${H - 20}"/><text class="m" x="${x(v)}" y="${H - 6}" font-size="10.5" text-anchor="middle">${fmt(v, rg.st < 0.1 - 1e-9 ? 2 : rg.st < 1 ? 1 : 0)}</text>`;
    if (opts.ref != null) s += `<line class="ref" x1="${x(opts.ref)}" x2="${x(opts.ref)}" y1="${top}" y2="${H - 20}"/>`;
    rows.forEach((r, i) => {
      const yy = top + rh * i + rh / 2;
      s += `<g data-tip="${esc(r.tip || `${r.label}: ${fmt(r.v)}`)}" ${r.id != null ? `data-id="${esc(r.id)}" style="cursor:pointer"` : ""}>`;
      s += `<rect x="0" y="${yy - rh / 2}" width="${W}" height="${rh}" fill="${r.sel ? "var(--tip)" : "transparent"}"/>`;
      s += `<text x="${lab - 8}" y="${yy + 4}" font-size="12.5" text-anchor="end"${r.bold ? ' font-weight="700"' : ""}>${esc(fitLab(r.label, lab))}</text>`;
      if (r.v == null) { s += `<text class="m" x="${lab}" y="${yy + 4}" font-size="11">too few diaries</text></g>`; return; }
      if (r.lo != null) s += `<line class="ci" x1="${x(r.lo)}" x2="${x(r.hi)}" y1="${yy}" y2="${yy}"/>`;
      s += `<circle cx="${x(r.v)}" cy="${yy}" r="${r.bold ? 5.5 : 4.5}" fill="${r.color || NAVY}" stroke="#fff" stroke-width=".8"/>`;
      s += `<text class="m" x="${x(r.hi != null ? r.hi : r.v) + 7}" y="${yy + 4}" font-size="11" style="paint-order:stroke;stroke:#fff;stroke-width:3px">${esc(r.text || fmt(r.v, opts.d == null ? 1 : opts.d))}</text></g>`;
    });
    el.innerHTML = `${s}</svg>${opts.table === false ? "" : dtable(el, ["", "Value", ...(rows.some((r) => r.lo != null) ? ["95% interval"] : [])], rows.map((r) => [r.label, r.v == null ? "too few diaries" : (r.text || fmt(r.v, opts.d == null ? 1 : opts.d)), ...(rows.some((q) => q.lo != null) ? [r.lo != null && r.v != null ? `${fmt(r.lo, opts.d == null ? 1 : opts.d)} to ${fmt(r.hi, opts.d == null ? 1 : opts.d)}` : ""] : [])]), opts.title)}`;
  }

  /* ---------- horizontal bars (optionally paired with a reference) ---------- */
  function bars(el, rows, opts = {}) {
    const W = Math.max(el.clientWidth || 520, 240), lab = W < 600 ? Math.min(opts.lab || 210, Math.round(W * 0.42)) : opts.lab || 210, right = 70, rh = opts.rh || 26, top = 4;
    const H = top + rows.length * rh + 22;
    const mx = Math.max(...rows.flatMap((r) => [r.v || 0, r.ref || 0]), 1);
    /* zoomed: a bar's length would mislead once the axis leaves zero, so bars become dots */
    const zoom = isZoom() && opts.zoom !== false;
    const zv = rows.flatMap((r) => [r.v, r.ref]).filter((v) => v != null);
    const rg = zoom ? zoomRange(Math.min(...zv), Math.max(...zv)) : niceRange(0, mx);
    const x = (v) => lab + (W - lab - right) * (v - (zoom ? rg.lo : 0)) / (rg.hi - (zoom ? rg.lo : 0));
    let s = `<svg width="${W}" height="${H + (zoom ? 20 : 0)}" role="img" aria-label="${esc(opts.title || "Bar chart")}">`;
    for (let v = zoom ? rg.lo : 0; v <= rg.hi + 1e-9; v += rg.st) s += `<line class="ax" x1="${x(v)}" x2="${x(v)}" y1="${top}" y2="${H - 18}"/><text class="m" x="${x(v)}" y="${H - 5}" font-size="10.5" text-anchor="middle">${fmt(v, rg.st < 0.1 - 1e-9 ? 2 : rg.st < 1 ? 1 : 0)}</text>`;
    if (zoom && rg.lo > 0) s += zoomNote(lab, H + 2);
    rows.forEach((r, i) => {
      const yy = top + rh * i;
      s += `<g data-tip="${esc(r.tip || r.label)}">`;
      s += `<text x="${lab - 8}" y="${yy + rh / 2 + 4}" font-size="12.5" text-anchor="end">${esc(fitLab(r.label, lab))}</text>`;
      if (r.v == null) { s += `<text class="m" x="${lab + 4}" y="${yy + rh / 2 + 4}" font-size="11">too few diaries</text></g>`; return; }
      if (zoom) s += `<line x1="${lab}" x2="${W - right}" y1="${yy + rh / 2}" y2="${yy + rh / 2}" stroke="#eef1f3"/><circle cx="${x(r.v)}" cy="${yy + rh / 2}" r="5" fill="${r.color || NAVY}" stroke="#fff"/>`;
      else s += `<rect x="${lab}" y="${yy + 5}" width="${Math.max(0, x(r.v) - lab)}" height="${rh - 10}" fill="${r.color || NAVY}" rx="2"/>`;
      if (r.ref != null) s += `<line x1="${x(r.ref)}" x2="${x(r.ref)}" y1="${yy + 2}" y2="${yy + rh - 2}" stroke="${GOLD}" stroke-width="3"/>`;
      s += `<text class="m" x="${x(Math.max(r.v, r.ref || 0)) + 6}" y="${yy + rh / 2 + 4}" font-size="11">${esc(r.text || fmt(r.v, 0))}</text></g>`;
    });
    el.innerHTML = `${s}</svg>${opts.table === false ? "" : dtable(el, ["", opts.vname || "Value", ...(rows.some((r) => r.ref != null) ? [opts.refname || "Comparison"] : [])], rows.map((r) => [r.label, r.v == null ? "too few diaries" : (r.text || fmt(r.v, 0)), ...(rows.some((q) => q.ref != null) ? [r.ref != null ? fmt(r.ref, 1) : ""] : [])]), opts.title)}`;
  }

  /* ---------- 24-hour stacked bar ---------- */
  function dayBar(el, segs, opts = {}) {
    const tot = segs.reduce((t, s) => t + (s.v || 0), 0) || 1;
    el.innerHTML = `<div class="daybar" role="img" aria-label="${esc(opts.title || "A day of 24 hours")}">${segs.filter((s) => s.v > 0).map((s) => {
      const p = 100 * s.v / tot;
      return `<div class="${dark(s.c) ? "" : "dk"}" style="width:${p}%;background:${s.c}" data-tip="${esc(`${s.label}: ${hm(s.v)} (${fmt(p)}% of the day)`)}">${p > 7 ? esc(s.short || s.label) : ""}</div>`;
    }).join("")}</div>${opts.table ? dtable(el, ["Activity", "Time per day", "Share of the day"], segs.filter((s) => s.v > 0).map((s) => [s.label, hm(s.v), `${fmt(100 * s.v / tot)}%`]), opts.title) : ""}`;
  }

  /* ---------- tempogram (stacked areas over the 96 quarter hours) ---------- */
  /* rows: [{s, sh1..sh12}] sorted by s; acts: subset of ACTS to show (others merged into gray) */
  /* Gaussian kernel smoothing across the 96 quarter-hour slots (bw = SD in slots).
     The kernel is truncated at 4 a.m. at both ends and renormalized, so shares still sum to 100. */
  function smoothSlots(rows, bw) {
    if (!bw) return rows;
    const K = Math.ceil(3 * bw), w = [];
    for (let j = -K; j <= K; j++) w.push(Math.exp(-0.5 * (j / bw) ** 2));
    return rows.map((r, i) => {
      const o = { ...r };
      for (let k = 1; k <= 12; k++) {
        let num = 0, den = 0;
        for (let j = -K; j <= K; j++) { const q = rows[i + j]; if (q) { num += w[j + K] * (q[`sh${k}`] || 0); den += w[j + K]; } }
        o[`sh${k}`] = num / den;
      }
      return o;
    });
  }
  /* opts.smooth: kernel SD in slots; smoothed charts are drawn through slot midpoints instead of steps */
  function tempogram(el, rows, opts = {}) {
    const W = Math.max(el.clientWidth || 640, 300), H = opts.h || 300, L = opts.bare ? 0 : 40, R = opts.bare ? 0 : 10, T = opts.bare ? 0 : 8, B = opts.bare ? 0 : 30;
    const x = (s) => L + (W - L - R) * s / 96;
    const y = (v) => T + (H - T - B) * (1 - v / 100);
    const order = opts.order || ACTS.map((a) => a.k);
    const sm = !!opts.smooth;
    rows = smoothSlots(rows, opts.smooth);
    let s = `<svg width="${W}" height="${H}" role="img" aria-label="${esc(opts.title || "Share of people in each activity by time of day")}">`;
    const cum = rows.map(() => 0);
    order.forEach((k) => {
      const a = ACTS[k - 1];
      const top = rows.map((r, i) => cum[i] + (r[`sh${k}`] || 0));
      let d;
      if (sm) {
        const n = rows.length - 1;
        d = `M${x(0)},${y(top[0])}` + rows.map((r, i) => `L${x(r.s + 0.5)},${y(top[i])}`).join("") + `L${x(96)},${y(top[n])}L${x(96)},${y(cum[n])}`;
        for (let i = n; i >= 0; i--) d += `L${x(rows[i].s + 0.5)},${y(cum[i])}`;
        d += `L${x(0)},${y(cum[0])}`;
      } else {
        d = `M${x(0)},${y(top[0])}`;
        rows.forEach((r, i) => { d += `L${x(r.s)},${y(top[i])}L${x(r.s + 1)},${y(top[i])}`; });
        for (let i = rows.length - 1; i >= 0; i--) d += `L${x(rows[i].s + 1)},${y(cum[i])}L${x(rows[i].s)},${y(cum[i])}`;
      }
      s += `<path d="${d}Z" fill="${a.c}" stroke="${a.c}" stroke-width=".3"/>`;
      top.forEach((v, i) => { cum[i] = v; });
    });
    if (opts.bare) {
      rows.forEach((r) => {
        const top = order.map((k) => ({ k, v: r[`sh${k}`] || 0 })).filter((q) => q.v >= 1).sort((a, b) => b.v - a.v).slice(0, 4);
        s += `<rect x="${x(r.s)}" y="0" width="${x(1) - x(0)}" height="${H}" fill="transparent" data-tip="${esc(`${clock(r.s * 15)}\n${top.map((q) => `${ACTS[q.k - 1].label}: ${fmt(q.v, 0)}%`).join("\n")}`)}"/>`;
      });
      el.innerHTML = `${s}</svg>`;
      return;
    }
    for (let v = 0; v <= 100; v += 25) s += `<text class="m" x="${L - 5}" y="${y(v) + 4}" font-size="10.5" text-anchor="end">${v}%</text>`;
    for (let h = 0; h <= 24; h += 3) {
      const lab = clock(h * 60);
      s += `<line x1="${x(h * 4)}" x2="${x(h * 4)}" y1="${T}" y2="${H - B + 4}" stroke="#fff" stroke-opacity=".55"/><text class="m" x="${x(h * 4)}" y="${H - 10}" font-size="10.5" text-anchor="middle">${lab}</text>`;
    }
    rows.forEach((r) => {
      const top = order.map((k) => ({ k, v: r[`sh${k}`] || 0 })).filter((q) => q.v >= 0.5).sort((a, b) => b.v - a.v).slice(0, 6);
      const tip = `${clock(r.s * 15)}-${clock(r.s * 15 + 15)}\n${top.map((q) => `${ACTS[q.k - 1].label}: ${fmt(q.v)}%`).join("\n")}`;
      s += `<rect x="${x(r.s)}" y="${T}" width="${x(1) - x(0)}" height="${H - T - B}" fill="transparent" data-tip="${esc(tip)}"/>`;
    });
    el.innerHTML = `${s}</svg>${opts.table === false ? "" : dtable(el, ["Hour starting", ...order.map((k) => ACTS[k - 1].label)], Array.from({ length: 24 }, (_, h) => { const rs = rows.filter((r) => Math.floor(r.s / 4) === h); return rs.length ? [clock(h * 60), ...order.map((k) => `${fmt(rs.reduce((t, r) => t + (r[`sh${k}`] || 0), 0) / rs.length, 0)}%`)] : null; }).filter(Boolean), `${opts.title || "Share of people in each activity"}, percent by hour`)}`;
  }
  /* minutes after 4:00 a.m. as a clock time */
  function clock(m) {
    const t = (240 + m) % 1440, h = Math.floor(t / 60), mm = t % 60;
    const ap = h < 12 ? "a.m." : "p.m.", h12 = h % 12 === 0 ? 12 : h % 12;
    return mm ? `${h12}:${String(mm).padStart(2, "0")} ${ap}` : `${h12} ${ap}`;
  }

  /* ---------- state tile map ---------- */
  /* vals: {fips: value}; opts: {diverge, unit, sel, tip(fips)} */
  function tileMap(el, vals, opts = {}) {
    const W = Math.min(Math.max(el.clientWidth || 560, 300), 640), cs = W / 12, H = cs * 8 + 6;
    const vs = Object.values(vals).filter((v) => v != null);
    const lo = Math.min(...vs), hi = Math.max(...vs), m = Math.max(Math.abs(lo), Math.abs(hi));
    let s = `<svg class="tilemap" width="${W}" height="${H}" role="img" aria-label="${esc(opts.title || "Map of states")}">`;
    Object.values(STATES).forEach((st) => {
      const v = vals[st.fips], fill = opts.diverge ? divColor(v, m) : binColor(v, lo, hi + 1e-9);
      const tip = opts.tip ? opts.tip(st.fips) : `${st.name}: ${v == null ? "n/a" : fmt(v)}`;
      const dk = v != null && (opts.diverge ? Math.abs(v) / m > 0.6 : (v - lo) / ((hi - lo) || 1) > 0.5);
      s += `<g data-fips="${st.fips}" data-tip="${esc(tip)}" tabindex="0" role="${opts.clickable ? "button" : "img"}" aria-label="${esc(tip)}"><rect class="${opts.sel === st.fips ? "sel" : ""}" x="${st.c * cs + 1}" y="${st.r * cs + 1}" width="${cs - 2}" height="${cs - 2}" rx="4" fill="${fill}"/>`;
      s += `<text x="${st.c * cs + cs / 2}" y="${st.r * cs + cs / 2 + 4}" font-size="${Math.max(9, cs * 0.26)}" text-anchor="middle" style="pointer-events:none;fill:${dk ? "#fff" : "#24313b"};font-weight:700">${st.abbr}</text></g>`;
    });
    s += "</svg>";
    let leg;
    if (opts.diverge) {
      leg = DIVERGE.map((c, i) => `<span><i style="background:${c}"></i>${i === 0 ? `−${fmt(m, opts.d || 0)}` : i === DIVERGE.length - 1 ? `+${fmt(m, opts.d || 0)}` : i === 3 ? "0" : ""}</span>`).join("");
    } else {
      leg = CIVIDIS.map((c, i) => `<span><i style="background:${c}"></i>${fmt(lo + (hi - lo) * i / CIVIDIS.length, opts.d || 0)}</span>`).join("") + `<span><i></i>${fmt(hi, opts.d || 0)}</span>`;
    }
    el.innerHTML = `${s}<div class="legend" aria-hidden="true">${leg}</div>${opts.table === false ? "" : dtable(el, ["State", opts.vname || "Value"], Object.values(STATES).slice().sort((a, b) => a.name.localeCompare(b.name)).map((st) => [st.name, vals[st.fips] == null ? "n/a" : fmt(vals[st.fips], opts.d == null ? 1 : opts.d)]), opts.title)}`;
  }

  /* ---------- interaction ---------- */
  function tooltips() {
    const tip = document.createElement("div");
    tip.className = "tooltip";
    tip.hidden = true;
    document.body.appendChild(tip);
    tip.setAttribute("role", "tooltip");
    const show = (t, cx, cy) => {
      if (!t || !t.getAttribute("data-tip")) { tip.hidden = true; return; }
      tip.textContent = t.getAttribute("data-tip");
      tip.hidden = false;
      const w = tip.offsetWidth, h = tip.offsetHeight;
      tip.style.left = `${Math.max(4, Math.min(cx + 14, window.innerWidth - w - 8))}px`;
      tip.style.top = `${cy + 16 + h > window.innerHeight ? Math.max(4, cy - h - 10) : cy + 16}px`;
    };
    const near = (t) => { const r = t.getBoundingClientRect(); return [r.left + Math.min(r.width, 60) / 2, r.bottom - 8]; };
    document.addEventListener("mousemove", (e) => show(e.target.closest && e.target.closest("[data-tip]"), e.clientX, e.clientY));
    /* keyboard: the tip of the focused element; touch: a tap shows the tip (phones have no hover) */
    document.addEventListener("focusin", (e) => { const t = e.target.closest && e.target.closest("[data-tip]"); if (t) show(t, ...near(t)); else tip.hidden = true; });
    document.addEventListener("focusout", () => { tip.hidden = true; });
    document.addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse") return; const t = e.target.closest && e.target.closest("[data-tip]"); show(t, e.clientX, e.clientY - 40); });
    window.addEventListener("scroll", () => { tip.hidden = true; }, { passive: true });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") tip.hidden = true; });
  }
  /* ---------- wayfinding across pages ---------- */
  /* the order a new visitor might follow; Previous / Next links at the foot of each page */
  const PAGES = [
    ["index.html", "Overview"], ["mine.html", "My day"], ["compare.html", "Compare your day"], ["trends.html", "Trends over time"], ["groups.html", "Compare groups"],
    ["persona.html", "Persona builder"], ["rhythm.html", "Daily rhythm"], ["places.html", "States"], ["activities.html", "Activities and feelings"],
    ["days.html", "The nine kinds of days"], ["wellbeing.html", "Well-being"], ["cases.html", "Use cases"], ["learn.html", "Curriculum"], ["about.html", "About the data"],
  ];
  function wayfinding() {
    const here = (window.location.pathname.split("/").pop() || "index.html").toLowerCase();
    const i = PAGES.findIndex(([f]) => f === here);
    const main = document.querySelector("main .sel");
    if (i >= 0 && main) {
      const p = PAGES[i - 1], n = PAGES[i + 1];
      main.insertAdjacentHTML("beforeend", `<nav class="nextprev" aria-label="Previous and next page">${p ? `<a class="prev" href="${p[0]}"><small>Previous</small>← ${esc(p[1])}</a>` : "<span></span>"}${n ? `<a class="next" href="${n[0]}"><small>Next</small>${esc(n[1])} →</a>` : "<span></span>"}</nav>`);
    }
    /* "Menu" label on the collapsed-navbar button */
    const tog = document.querySelector("#quarto-header .navbar-toggler");
    if (tog && !tog.querySelector(".tog-lbl")) { tog.insertAdjacentHTML("beforeend", '<span class="tog-lbl">Menu</span>'); tog.setAttribute("aria-label", "Open the menu of pages"); }
    /* first visit: a one-time pointer to the menu */
    let seen = true;
    try { seen = localStorage.getItem("sel-atus-menu-seen") === "1"; } catch (e) { /* ignore */ }
    if (seen) return;
    const markSeen = () => { try { localStorage.setItem("sel-atus-menu-seen", "1"); } catch (e) { /* ignore */ } };
    const narrow = tog && tog.offsetParent !== null;
    const target = narrow ? tog : [...document.querySelectorAll("#quarto-header .navbar .nav-link.dropdown-toggle")].find((a) => /explore/i.test(a.textContent));
    if (!target) return;
    const tip = document.createElement("div");
    tip.className = "menutip";
    tip.setAttribute("role", "note");
    tip.innerHTML = `<span class="lead">Start here:</span> ${narrow ? "tap <b>Menu</b> to see every page of the explorer." : "every page is in this bar. <b>My day</b> and <b>Explore</b> open lists of pages; <b>Use cases</b> has guided questions to start with."} <button type="button" aria-label="Close this tip">×</button>`;
    document.body.appendChild(tip);
    /* if the screen changes so its target is hidden (phone rotated, window widened), drop the tip for now; it returns on the next page */
    const place = () => { if (target.offsetParent === null) { tip.remove(); window.removeEventListener("resize", place); return; } const r = target.getBoundingClientRect(); tip.style.top = `${r.bottom + window.scrollY + 10}px`; tip.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - tip.offsetWidth - 8))}px`; };
    place();
    window.addEventListener("resize", place);
    const close = () => { tip.remove(); markSeen(); window.removeEventListener("resize", place); };
    tip.querySelector("button").addEventListener("click", close);
    target.addEventListener("click", close, { once: true });
  }
  /* keyboard access: chart marks, cards and rows that respond to clicks get a tab stop,
     a button role and Enter/Space; marks with only a tooltip get a tab stop so the tip can be read */
  const CLICKABLE = "[data-k],[data-id],[data-code],[data-leaf],[data-pick],[data-fips],[data-case],[data-f]";
  function keyboard() {
    const fix = (root) => {
      root.querySelectorAll(`main :is(${CLICKABLE})`).forEach((el) => {
        if (el.matches("a,button,input,select,option,textarea,label") || el.closest("a,button,select") || el.hasAttribute("tabindex")) return;
        el.setAttribute("tabindex", "0"); el.dataset.kb = "1";
        if (!el.hasAttribute("role")) el.setAttribute("role", "button");
        if (!el.hasAttribute("aria-label")) { const t = el.getAttribute("data-tip") || el.textContent.trim().replace(/\s+/g, " ").slice(0, 120); if (t) el.setAttribute("aria-label", t); }
      });
    };
    let q = null;
    new MutationObserver(() => { if (!q) q = setTimeout(() => { q = null; fix(document); }, 60); }).observe(document.body, { childList: true, subtree: true });
    fix(document);
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const t = e.target;
      if (!t || !t.dataset || t.dataset.kb !== "1") return;
      e.preventDefault();
      t.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    });
  }
  const param = (k) => new URLSearchParams(window.location.search).get(k);
  function setParams(obj) {
    const q = new URLSearchParams(window.location.search);
    Object.entries(obj).forEach(([k, v]) => (v == null || v === "" ? q.delete(k) : q.set(k, v)));
    window.history.replaceState(null, "", `${window.location.pathname}?${q}`);
  }
  /* segmented buttons: el gets buttons from opts [{v, label}], calls fn(v) */
  function seg(el, opts, cur, fn) {
    el.innerHTML = opts.map((o) => `<button type="button" data-v="${esc(o.v)}" aria-pressed="${String(o.v) === String(cur)}">${esc(o.label)}</button>`).join("");
    el.onclick = (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      el.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      fn(b.dataset.v);
    };
  }
  const options = (sel, list, cur) => {
    sel.innerHTML = list.map((o) => o.group != null
      ? `<optgroup label="${esc(o.group)}">${o.items.map((i) => `<option value="${esc(i.v)}"${String(i.v) === String(cur) ? " selected" : ""}>${esc(i.label)}</option>`).join("")}</optgroup>`
      : `<option value="${esc(o.v)}"${String(o.v) === String(cur) ? " selected" : ""}>${esc(o.label)}</option>`).join("");
  };
  /* measure menu grouped by domain */
  function measureOptions(sel, measures, cur) {
    const doms = [...new Set(measures.map((m) => m.domain))];
    options(sel, doms.map((d) => ({ group: d, items: measures.filter((m) => m.domain === d).map((m) => ({ v: m.key, label: m.label })) })), cur);
  }
  /* copy the current view's link */
  function shareButton(btn) {
    if (!btn) return;
    btn.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(window.location.href); btn.textContent = "Link copied"; } catch (e) { btn.textContent = "Copy the address bar"; }
      setTimeout(() => { btn.textContent = "Copy link to this view"; }, 1800);
    });
  }
  /* download rows as CSV */
  function download(name, rows) {
    if (!rows.length) return;
    const cols = Object.keys(rows[0]);
    const q = (v) => (v == null ? "" : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
    const text = [cols.join(","), ...rows.map((r) => cols.map((c) => q(r[c])).join(","))].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
    a.download = name;
    a.click();
  }

  /* plain / technical switch, remembered between pages */
  function viewSwitch() {
    const set = (v) => {
      document.body.classList.toggle("view-tech", v === "tech");
      document.querySelectorAll("[data-view]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.view === v)));
      try { localStorage.setItem("sel-atus-view", v); } catch (e) { /* ignore */ }
      document.dispatchEvent(new CustomEvent("sel-view", { detail: v }));
    };
    let v = "plain";
    try { v = localStorage.getItem("sel-atus-view") || "plain"; } catch (e) { /* ignore */ }
    set(v);
    document.addEventListener("click", (e) => { const b = e.target.closest("[data-view]"); if (b) set(b.dataset.view); });
  }
  const isTech = () => document.body.classList.contains("view-tech");
  /* "Differences that make a difference": zoom value axes to the range of the data,
     remembered between pages; every [data-zoom] button toggles it */
  const isZoom = () => document.body.classList.contains("zoomed");
  function zoomSwitch() {
    const set = (on, fire) => {
      document.body.classList.toggle("zoomed", on);
      document.querySelectorAll("[data-zoom]").forEach((b) => b.setAttribute("aria-pressed", String(on)));
      try { localStorage.setItem("sel-atus-zoom", on ? "1" : "0"); } catch (e) { /* ignore */ }
      if (fire) document.dispatchEvent(new CustomEvent("sel-zoom", { detail: on }));
    };
    /* only pages with a zoom button (Trends, for now) can be zoomed */
    if (!document.querySelector("[data-zoom]")) { document.body.classList.remove("zoomed"); return; }
    let on = false;
    try { on = localStorage.getItem("sel-atus-zoom") === "1"; } catch (e) { /* ignore */ }
    set(on, false);
    document.addEventListener("click", (e) => { const b = e.target.closest("[data-zoom]"); if (b) set(!isZoom(), true); });
  }
  /* range for a zoomed axis: the data (and intervals) plus a little room */
  function zoomRange(lo, hi) {
    const span = (hi - lo) || Math.abs(hi) * 0.1 || 1, pad = span * 0.08;
    const st = niceStep(span + 2 * pad, 6);
    const z = Math.floor((lo - pad) / st) * st;
    return { lo: lo >= 0 ? Math.max(0, z) : z, hi: Math.ceil((hi + pad) / st) * st, st };
  }
  /* note drawn on a zoomed chart: the axis no longer starts at zero */
  const zoomNote = (x, y) => `<g class="zoomnote"><rect x="${x}" y="${y}" width="196" height="16" rx="3" fill="#fdecef"/><text x="${x + 6}" y="${y + 12}" font-size="10.5" style="fill:#c8102e;font-weight:700">Zoomed in: axis does not start at 0</text></g>`;

  /* redraw on resize, and when the zoom switch changes */
  function onResize(fn) {
    let t, w = window.innerWidth;
    window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => { if (window.innerWidth !== w) { w = window.innerWidth; fn(); } }, 200); });
    document.addEventListener("sel-zoom", () => fn());
  }

  /* ---- Download a figure as PNG ----
     Every element marked data-fig gets a "Download PNG" button. The PNG holds the title
     (the figure's first heading, else data-fig's value), the current selections, the
     figure as shown, its notes and source, and a credit line. data-fig-context="#id"
     adds that element's text above the title; data-fig-add="#id" appends an element
     (such as a shared legend) below the figure. The copy is laid out off screen, its
     computed styles inlined, and drawn through an SVG foreignObject. Browsers that
     refuse to export that canvas (Safari) get the same picture as an SVG file. */
  const FIG_CSS = ["display", "box-sizing", "width", "height", "min-width", "min-height", "margin-top", "margin-right", "margin-bottom", "margin-left",
    "padding-top", "padding-right", "padding-bottom", "padding-left", "border-top", "border-right", "border-bottom", "border-left",
    "border-radius", "border-collapse", "border-spacing", "background-color", "background-image", "box-shadow", "color", "opacity",
    "font-family", "font-size", "font-weight", "font-style", "line-height", "letter-spacing", "text-align", "text-transform",
    "text-decoration-line", "vertical-align", "white-space", "word-break", "overflow-wrap", "text-overflow", "overflow-x", "overflow-y",
    "position", "top", "left", "right", "bottom", "flex-direction", "flex-wrap", "flex-grow", "flex-shrink", "flex-basis",
    "justify-content", "align-items", "align-self", "gap", "row-gap", "column-gap", "grid-template-columns", "grid-template-rows",
    "grid-column", "grid-row", "list-style-type", "table-layout", "visibility", "transform", "transform-origin", "z-index", "writing-mode", "text-orientation"];
  const FIG_SVG = ["fill", "fill-opacity", "stroke", "stroke-width", "stroke-opacity", "stroke-dasharray", "stroke-linecap", "stroke-linejoin",
    "opacity", "font-family", "font-size", "font-weight", "font-style", "text-anchor", "dominant-baseline", "paint-order", "display", "visibility"];
  let figFont = null;
  const fontData = () => figFont || (figFont = fetch(new URL("../fonts/merriweather-latin.woff2", document.querySelector('script[src*="core.js"]').src))
    .then((r) => r.blob()).then((b) => new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(b); }))
    .catch(() => ""));
  const figText = (el) => (el ? (el.innerText || el.textContent).replace(/\s+/g, " ").trim() : "");
  /* what the reader picked: labelled menus, pressed segmented buttons and sliders inside the figure,
     plus any listed in data-fig-show="#id,#id" (controls that sit outside it) */
  function figChoices(fig) {
    const roots = [fig, ...(fig.dataset.figShow || "").split(",").filter(Boolean).map((s) => document.querySelector(s.trim())).filter(Boolean)];
    const seen = new Set(), out = [];
    roots.forEach((r) => (r.matches("select, .seg, input[type=range]") ? [r] : [...r.querySelectorAll("select, .seg, input[type=range]")]).forEach((c) => {
      if (seen.has(c) || c.closest(".figbar,details,[hidden]") || c.offsetParent === null) return;
      seen.add(c);
      if (c.matches("select")) {
        const o = c.options[c.selectedIndex]; if (!o) return;
        const lab = c.labels && c.labels[0] ? figText(c.labels[0]).replace(figText(c), "").replace(/\s+/g, " ").trim() : (c.getAttribute("aria-label") || "");
        out.push(lab ? `${lab}: ${o.text}` : o.text);
      } else if (c.matches(".seg")) {
        const b = c.querySelector('[aria-pressed="true"]'); if (!b) return;
        const lab = c.getAttribute("aria-label");
        out.push(lab ? `${lab}: ${figText(b)}` : figText(b));
      } else {
        const lab = c.labels && c.labels[0] ? figText(c.labels[0]) : ""; if (lab) out.push(lab);
      }
    }));
    return out;
  }
  function figInline(src, dst) {
    const cs = getComputedStyle(src), svg = src instanceof SVGElement;
    const props = svg ? FIG_SVG : FIG_CSS;
    dst.setAttribute("style", props.map((p) => `${p}:${cs.getPropertyValue(p)}`).join(";"));
    for (let i = 0; i < src.children.length; i++) figInline(src.children[i], dst.children[i]);
  }
  async function figExport(fig, btn) {
    const old = btn.textContent; btn.textContent = "Preparing…"; btn.disabled = true;
    const host = document.createElement("div");
    try {
      const W = Math.max(560, Math.min(1400, Math.ceil(fig.getBoundingClientRect().width)));
      const heads = [...fig.querySelectorAll("h1,h2,h3,h4")].filter((h) => figText(h) && h.offsetParent !== null && !h.classList.contains("sr-only"));
      /* data-fig text is the title when given; the figure's own first heading then stays as a subtitle */
      const title = fig.dataset.fig || (heads.length ? figText(heads[0]) : figText(document.querySelector("main h1")));
      const ctx = fig.dataset.figContext ? figText(document.querySelector(fig.dataset.figContext)).replace(/^(\d+)(?=[A-Za-z])/, "$1. ") : "";
      const choices = figChoices(fig);
      const body = fig.cloneNode(true);
      if (heads.length && !fig.dataset.fig) { const i = [...fig.querySelectorAll("h1,h2,h3,h4")].indexOf(heads[0]); body.querySelectorAll("h1,h2,h3,h4")[i].remove(); }
      body.querySelectorAll(".figbar, .ctl, select, input, button, .seg, details, .hint, .say, .sr-only, [hidden], .pbuild").forEach((e) => e.remove());
      body.removeAttribute("data-fig");
      body.querySelectorAll("p.cap, div.cap").forEach((p) => { p.innerHTML = p.innerHTML.replace(/[^.]*\b(Hover|Click|tap)\b[^.]*\.\s*/g, ""); if (!figText(p)) p.remove(); });
      const adds = (fig.dataset.figAdd || "").split(",").filter(Boolean).map((s) => document.querySelector(s.trim())).filter(Boolean).map((e) => e.cloneNode(true));
      /* notes and source: inside the figure, else in its panel, else the page caption, else the standard source */
      const hasSrc = /SOURCE:/.test(figText(body));
      let notes = "";
      if (!hasSrc) {
        const panel = fig.closest(".panel") || fig;
        const near = [...panel.querySelectorAll(".cap")].find((c) => /SOURCE:/.test(c.textContent) && !fig.contains(c));
        const page = document.getElementById("cap");
        notes = near ? near.innerHTML : page && /SOURCE:/.test(page.textContent) ? page.innerHTML : `<b>SOURCE:</b> ${SOURCE}`;
      }
      const url = window.location.href.replace(/^https?:\/\//, "").split("#")[0];
      const today = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
      host.className = "sel figexport";
      host.style.cssText = `position:absolute;left:-20000px;top:0;width:${W}px;max-width:none;display:block;background:#fff;padding:22px 24px 18px`;
      host.innerHTML = `${ctx ? `<p class="figctx">${esc(ctx)}</p>` : ""}<h2 class="figtitle">${esc(title)}</h2>${choices.length ? `<p class="figshow">Showing: ${esc(choices.join(" · "))}</p>` : ""}<div class="figbody"></div><div class="figadds"></div>${notes ? `<p class="cap fignotes">${notes}</p>` : ""}<p class="figcredit">ATUS Explorer, Social Ecology Lab, Iowa State University · ${esc(url)} · Downloaded ${esc(today)}</p>`;
      host.querySelector(".figbody").appendChild(body);
      adds.forEach((a) => host.querySelector(".figadds").appendChild(a));
      host.querySelectorAll("[id]").forEach((e) => e.removeAttribute("id"));
      document.body.appendChild(host);
      host.querySelectorAll(".scroll, [style*='max-height'], [style*='overflow']").forEach((e) => { e.style.maxHeight = "none"; e.style.overflow = "visible"; });
      /* widen to fit anything that spills past the box (wide tables), then measure the height */
      const hl = host.getBoundingClientRect().left;
      let right = 0;
      host.querySelectorAll(".figbody *").forEach((e) => { const r = e.getBoundingClientRect(); if (r.width) right = Math.max(right, r.right - hl); });
      const Wf = Math.ceil(Math.max(W, host.scrollWidth, right + 24));
      host.style.width = `${Wf}px`;
      const H = Math.ceil(host.scrollHeight);
      const copy = host.cloneNode(true);
      figInline(host, copy);
      copy.style.position = "static"; copy.style.left = "0"; copy.style.margin = "0";
      const font = await fontData();
      const xml = new XMLSerializer().serializeToString(copy);
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Wf}" height="${H}" viewBox="0 0 ${Wf} ${H}"><style>${font ? `@font-face{font-family:Merriweather;font-weight:300 900;src:url(${font}) format("woff2");}` : ""}</style><foreignObject x="0" y="0" width="${Wf}" height="${H}">${xml}</foreignObject></svg>`;
      /* file name: the title, plus the figure's own heading or first choice when the title is a fixed one, so side-by-side figures differ */
      const extra = fig.dataset.fig ? (heads.length ? figText(heads[0]) : choices.length ? choices[0].split(": ").pop() : "") : "";
      const name = `${title || "atus-chart"} ${extra}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "atus-chart";
      const save = (blob, ext) => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `${name}.${ext}`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
      const img = new Image();
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      await img.decode().catch(() => new Promise((ok, no) => { img.onload = ok; img.onerror = no; }));
      await new Promise((r) => setTimeout(r, 60));
      const scale = 2, cv = document.createElement("canvas");
      cv.width = Wf * scale; cv.height = H * scale;
      const g = cv.getContext("2d");
      g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height);
      g.drawImage(img, 0, 0, cv.width, cv.height);
      try {
        const blob = await new Promise((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error("empty"))), "image/png"));
        save(blob, "png");
      } catch (e) {
        save(new Blob([svg], { type: "image/svg+xml" }), "svg");
      }
      btn.textContent = "Downloaded";
    } catch (e) {
      console.error(e); btn.textContent = "Download failed";
    } finally {
      host.remove(); btn.disabled = false;
      setTimeout(() => { btn.textContent = old; }, 1600);
    }
  }
  function figButtons() {
    const add = () => document.querySelectorAll("main [data-fig]").forEach((fig) => {
      const last = fig.lastElementChild;
      if (last && last.classList.contains("figbar")) return;
      fig.querySelectorAll(":scope > .figbar").forEach((b) => b.remove());
      const bar = document.createElement("div");
      bar.className = "figbar";
      bar.innerHTML = `<button type="button" class="figdl" aria-label="Download this chart as a PNG image, with its title, notes and source">Download PNG</button>`;
      bar.firstChild.addEventListener("click", (e) => figExport(fig, e.currentTarget));
      fig.appendChild(bar);
    });
    let q = null;
    new MutationObserver(() => { if (!q) q = setTimeout(() => { q = null; add(); }, 80); }).observe(document.querySelector("main") || document.body, { childList: true, subtree: true });
    add();
  }

  /* ---------- feature switches ----------
     assets/features.json lists what is turned off: "page:<file>" for a whole page, "<file>|<slug>" for a panel or
     curriculum module, "case:<id>" for a use case. Missing or unreadable file = everything on. Visitors get the
     published file; a signed-in admin (GitHub token in sessionStorage, see admin.html) sees everything, with
     switches, and edits a draft kept in localStorage until Publish (assets/js/admin.js). */
  const HERE = (window.location.pathname.split("/").pop() || "index.html").toLowerCase();
  const ASSETS = new URL("../", document.querySelector('script[src*="core.js"]').src);
  const ADMIN_KEY = "sel-atus-admin-token", DRAFT_KEY = "sel-atus-features-draft";
  const isAdmin = () => { try { return !!sessionStorage.getItem(ADMIN_KEY); } catch (e) { return false; } };
  const FEAT = { off: new Set(), labels: {}, published: { off: [], labels: {} }, ready: false };
  const isOff = (k) => FEAT.off.has(k);
  const fslug = (t) => String(t).toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
  /* stable keys for the page's panels and modules, from their static headings (taken before page scripts change them) */
  function tagFeatures() {
    const main = document.querySelector("main .sel");
    if (!main) return;
    const used = new Set(), secN = {};
    let i = 0;
    main.querySelectorAll(".panel, details.module").forEach((el) => {
      i += 1;
      if (el.parentElement.closest(".panel, details.module")) return;
      const h = el.matches("details.module") ? el.querySelector("summary h2, summary h3, summary") : el.querySelector("h2, h3, h4");
      let t = h ? h.textContent.replace(/\s+/g, " ").trim() : "";
      if (!t && el.dataset.fig && el.dataset.fig !== "true") t = el.dataset.fig;
      if (!t) {
        /* heading filled in later by the page script: name it after its section heading */
        let s = null;
        for (let a = el; a && a !== main && !s; a = a.parentElement) {
          s = a.previousElementSibling;
          while (s && s.tagName !== "H2") s = s.previousElementSibling;
        }
        const sec = s ? s.textContent.replace(/\s+/g, " ").trim() : "";
        if (sec) { const k = `sec:${sec}`; secN[k] = (secN[k] || 0) + 1; t = `${sec}${secN[k] > 1 ? ` (${secN[k]})` : ""}`; }
      }
      const base = el.matches("details.module") ? `module-${el.dataset.m || i}` : el.id || (t ? fslug(t) : `panel-${i}`);
      let k = `${HERE}|${base}`, n = 2;
      while (used.has(k)) k = `${HERE}|${base}-${n++}`;
      used.add(k);
      el.dataset.feat = k;
      el.dataset.featLabel = el.dataset.featLabel || t || `Panel ${i}`;
    });
  }
  const pageOf = (href) => String(href || "").split(/[?#]/)[0].split("/").pop().toLowerCase();
  function applyFeatures() {
    if (!FEAT.ready) return;
    const adm = isAdmin();
    document.body.classList.toggle("sel-admin", adm);
    document.querySelectorAll("[data-feat]").forEach((el) => el.classList.toggle("feat-off", isOff(el.dataset.feat)));
    /* pages: menu items, overview cards, next/previous links */
    const pOff = (a) => { const f = pageOf(a.getAttribute("href")); return !!f && isOff(`page:${f}`); };
    document.querySelectorAll("#quarto-header a.dropdown-item, #quarto-header a.nav-link").forEach((a) => (a.closest("li") || a).classList.toggle("feat-off", pOff(a)));
    document.querySelectorAll("#quarto-header .dropdown-menu").forEach((m) => {
      const items = [...m.querySelectorAll("a.dropdown-item")], li = m.closest("li");
      if (li) li.classList.toggle("feat-off", items.length > 0 && items.every(pOff));
    });
    /* next/previous: skip pages that are off (admins keep the full sequence) */
    const np = document.querySelector("main .nextprev"), npi = PAGES.findIndex(([f]) => f === HERE);
    if (np && npi >= 0) {
      const on = (f) => adm || !isOff(`page:${f}`);
      let p = null, n = null;
      for (let j = npi - 1; j >= 0 && !p; j--) if (on(PAGES[j][0])) p = PAGES[j];
      for (let j = npi + 1; j < PAGES.length && !n; j++) if (on(PAGES[j][0])) n = PAGES[j];
      np.innerHTML = `${p ? `<a class="prev" href="${p[0]}"><small>Previous</small>← ${esc(p[1])}</a>` : "<span></span>"}${n ? `<a class="next" href="${n[0]}"><small>Next</small>${esc(n[1])} →</a>` : "<span></span>"}`;
    }
    /* text that only makes sense while another page is on (data-needs="<file>") */
    document.querySelectorAll("main [data-needs]").forEach((el) => el.classList.toggle("feat-off", !adm && isOff(`page:${el.dataset.needs}`)));
    document.querySelectorAll("main a.card, main .nextprev a").forEach((a) => a.classList.toggle("feat-off", pOff(a)));
    /* any other link to a page that is off: buttons go, text links read as plain text */
    if (!adm) document.querySelectorAll("main .sel a[href]").forEach((a) => {
      if (a.matches(".card, .nextprev a")) return;
      const off = pOff(a);
      if (a.matches(".btn")) { a.classList.toggle("feat-off", off); return; }
      if (off && !a.classList.contains("link-off")) { a.classList.add("link-off"); a.setAttribute("tabindex", "-1"); a.setAttribute("aria-disabled", "true"); }
    });
    const main = document.querySelector("main .sel");
    if (!main) return;
    /* a section heading (and its hints) goes when everything under it is off */
    /* a tab goes when everything in its pane is off */
    main.querySelectorAll(".tabpane[data-tab]").forEach((p) => {
      const b = main.querySelector(`.tabbar [data-tab="${p.dataset.tab}"]`), f = [...p.querySelectorAll("[data-feat]")];
      if (b) b.classList.toggle("feat-off", f.length > 0 && f.every((e) => e.classList.contains("feat-off")));
    });
    main.querySelectorAll(":scope > h2, :scope > .tabpane > h2").forEach((h) => {
      const sec = [];
      let s = h.nextElementSibling, any = false, all = true;
      while (s && s.tagName !== "H2" && !s.matches(".nextprev")) {
        const f = s.matches("[data-feat]") ? [s] : [...s.querySelectorAll(":scope > [data-feat]")];
        if (f.length) { any = true; if (!f.every((e) => e.classList.contains("feat-off"))) all = false; if (!s.matches("[data-feat]")) sec.push(s); }
        else if (s.matches("p.hint, p.cap, .key, .takeaway")) sec.push(s);
        else all = false;
        s = s.nextElementSibling;
      }
      [h, ...sec].forEach((e) => e.classList.toggle("feat-auto", any && all));
    });
    /* the whole page */
    const off = isOff(`page:${HERE}`);
    main.classList.toggle("page-off", off && !adm);
    let note = main.querySelector(":scope > .pageoff-note");
    if (off && !note) {
      main.insertAdjacentHTML("afterbegin", '<div class="pageoff-note panel soft"></div>');
      note = main.querySelector(":scope > .pageoff-note");
    }
    if (note) {
      note.hidden = !off;
      note.innerHTML = adm ? "<b>Admin:</b> this page is turned off. Visitors see only a short notice. Turn it back on with <b>This page</b> in the bar at the bottom."
        : '<h2 style="margin-top:0">This page is not available right now</h2><p>It has been turned off by the dashboard administrator. <a href="index.html">Go to the Overview</a>.</p>';
    }
    document.dispatchEvent(new CustomEvent("sel-features"));
  }
  const featReady = (async () => {
    try {
      const r = await fetch(new URL(`features.json?v=${Date.now()}`, ASSETS), { cache: "no-store" });
      if (r.ok) { const j = await r.json(); if (j && Array.isArray(j.off)) FEAT.published = { off: j.off, labels: j.labels || {} }; }
    } catch (e) { /* no settings file: everything on */ }
    let cur = FEAT.published;
    if (isAdmin()) { try { const d = JSON.parse(localStorage.getItem(DRAFT_KEY)); if (d && Array.isArray(d.off)) cur = d; } catch (e) { /* ignore */ } }
    FEAT.off = new Set(cur.off);
    FEAT.labels = Object.assign({}, FEAT.published.labels, cur.labels || {});
    FEAT.ready = true;
    return FEAT;
  })();
  tagFeatures();
  featReady.then(() => {
    applyFeatures();
    /* page scripts add links and buttons later (use case steps, My day results): re-check them when a page is off */
    if (!isAdmin() && [...FEAT.off].some((k) => k.startsWith("page:"))) {
      let q = null;
      new MutationObserver(() => { if (!q) q = setTimeout(() => { q = null; applyFeatures(); }, 120); }).observe(document.querySelector("main") || document.body, { childList: true, subtree: true });
    }
    if (isAdmin() && HERE !== "admin.html") { const s = document.createElement("script"); s.src = new URL("js/admin.js", ASSETS).href; document.body.appendChild(s); }
  });

  document.addEventListener("DOMContentLoaded", () => { tooltips(); keyboard(); viewSwitch(); zoomSwitch(); wayfinding(); figButtons(); applyFeatures(); });

  return {
    $, esc, fmt, int, hm, lc, caption, SOURCE, csv, fail, base, trends, PERIODS, YEARS, MODES, valText,
    NAVY, GOLD, SERIES, CIVIDIS, DIVERGE, ACTS, BLS, PROFILES, STATES, dark, clock,
    niceRange, binColor, divColor, lineChart, dots, bars, dayBar, tempogram, smoothSlots, tileMap,
    param, setParams, seg, options, measureOptions, shareButton, download, isTech, isZoom, onResize,
    PAGES, FEAT, featReady, isOff, isAdmin, applyFeatures, ADMIN_KEY, DRAFT_KEY, HERE, howto, takeaway,
  };
})();
