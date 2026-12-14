/* Curriculum: self-check questions with answers computed from the site's data, and module progress. */
(async () => {
  "use strict";
  const S = window.SEL;
  let B, T, RESP, LX, PR, WB;
  try { [B, T, RESP, LX, PR, WB] = await Promise.all([S.base(), S.trends(), S.csv("response"), S.csv("lexicon"), S.csv("lpa_profiles"), S.csv("wb_est")]); } catch (e) { S.fail(e); return; }
  await S.featReady;
  const c = (k, t, did = 1, g = 1) => ((((T[k] || {})[did] || {})[g]) || {})[t];
  const lx = (lev, code) => LX.find((r) => r.lev === lev && r.code === code && r.per === 0 && r.sex === 0);
  /* well-being estimates (wb_est.csv from 15e) */
  const WI = {};
  WB.forEach((r) => { WI[`${r.src}|${r.gvar}|${r.level}|${r.outcome}`] = r; });
  const w = (s, g, l, o) => WI[`${s}|${g}|${l}|${o}`];
  const wlab = (s, g, l) => String((WB.find((r) => r.src === s && r.gvar === g && r.level === l) || {}).levlab || "").replace(/ \(formerly North Central\)/, "");
  const wdiff = (a, b) => a && b && Math.abs(a.est - b.est) > 1.96 * Math.sqrt(a.se ** 2 + b.se ** 2);
  const wci = (r, d = 2) => `${S.fmt(r.est, d)} (95% CI ${S.fmt(r.est - 1.96 * r.se, d)} to ${S.fmt(r.est + 1.96 * r.se, d)})`;
  const people = (g, l) => (w("rs", g, l, "rested") || {}).n;
  const stRank = (src, o, minN) => Object.keys(S.STATES).map((f) => ({ f: Number(f), r: w(src, "state", Number(f), o), n: people("state", Number(f)) })).filter((x) => x.r && x.n >= (minN || 0)).sort((a, b) => b.r.est - a.r.est);
  const sname = (x) => S.STATES[x.f].name;

  /* each check: questions with a reveal; answers from the data */
  const Q = {
    q1: [
      { q: "On an average day in 2025, how long did Americans aged 15+ sleep? Guess first, then check.", a: `${S.hm(c("sleep", 2025).mean)} (95% CI ${S.hm(c("sleep", 2025).mean - 1.96 * c("sleep", 2025).se)} to ${S.hm(c("sleep", 2025).mean + 1.96 * c("sleep", 2025).se)}). In 2003 it was ${S.hm(c("sleep", 2003).mean)}. <a href="trends.html?m=sleep&dim=all">See the trend</a>.` },
      { q: "Why does the diary start at 4 a.m. rather than midnight?", a: "Few people change activities at 4 a.m. (most are asleep), so the night's sleep stays in one piece instead of being split across two days." },
      { q: "Can the ATUS tell us how many hours a particular person works in a typical week? Why or why not?", a: "Not from the diary: each person reports one day. The diary describes days across the population. (The interview does ask about usual weekly hours, a different measure.)" },
    ],
    q2: [
      { q: "What is the six-digit code for watching TV, and which broad category does it belong to?", a: `120303 (television and movies, not religious) in category 12, socializing, relaxing and leisure. On an average day ${S.fmt(lx(3, 120303) ? lx(3, 120303).pt : null, 0)}% of people watch some TV. <a href="activities.html?c=12.1203">Find it in the lexicon</a>.` },
      { q: "In 2025, Americans averaged about how many minutes of sports, exercise and recreation per day, and what share did any?", a: (() => { const r = c("exercise", 2025); return `${S.fmt(r.mean, 0)} minutes on average, but only ${S.fmt(r.pt, 0)}% did any; those who did averaged about ${S.hm(r.mean / (r.pt / 100))}. This is why "minutes among doers" matters. <a href="trends.html?m=exercise&mode=doers&dim=all">See it</a>.`; })() },
      { q: "Why might 'time alone' look low for people who live alone, even though they live by themselves?", a: "Who-with is not recorded for sleep, grooming and personal care, and the measure here excludes time at work. Much of the day for everyone is outside the who-with measure." },
    ],
    q3: [
      { q: "What was the ATUS response rate for the 2005 sample, and for the latest sample year shown?", a: (() => { const a = RESP.find((r) => r.sampyear === 2005), b = RESP[RESP.length - 1]; return `${S.fmt(a.rr, 0)}% in 2005 and ${S.fmt(b.rr, 0)}% in ${b.sampyear}.`; })() },
      { q: "The 2025 estimate of TV time has a 95% interval of about ± how many minutes? Why is the interval wider in 2025 than in 2003?", a: `About ±${S.fmt(1.96 * c("tv", 2025).se, 0)} minutes in 2025 versus ±${S.fmt(1.96 * c("tv", 2003).se, 0)} in 2003, because the 2025 sample (${S.int(c("tv", 2025).n)} diaries) is much smaller than 2003's (${S.int(c("tv", 2003).n)}).` },
      { q: "A group in your chart rests on 45 diaries. What should you do?", a: "Treat it with caution: intervals will be wide. Use a broader group, or pool years (2003-2025 instead of a single period), to get above 100 diaries." },
    ],
    q4: [
      { q: "Is this descriptive, exploratory or causal? 'Men spent twice as much time on food preparation in 2025 as in 2003.'", a: "Descriptive: it states what is, without explaining why." },
      { q: "TV time rose for the nation from 2003 to 2019 (about 155 to 169 minutes a day). Name one composition explanation and one behavioral explanation.", a: "Composition: the population got older, and older people watch more TV. Behavior: people within each age group changed how much they watch. Split by age on Trends to see which dominates. (By 2025 national TV time was back near its 2003 level, even though the population kept aging: within age groups, TV time fell.)" },
      { q: "People in the top income quarter have less leisure than those in the bottom quarter. Does income reduce leisure?", a: (() => { const a = c("p_leis", 9000, B.D.inc.did, 1), b = c("p_leis", 9000, B.D.inc.did, 4); return `Not necessarily. Leisure averaged ${S.hm(a.mean)} in the bottom quarter and ${S.hm(b.mean)} in the top (2003-2025), but top-income people are far more often employed. Work status confounds the comparison.`; })() },
    ],
    q5: [
      { q: "Where would you go to see what share of people are working at 10 a.m. on weekdays?", a: '<a href="rhythm.html?a=day:1&b=day:2&act=4&t=24">Daily rhythm</a>: choose weekday and weekend, follow Work, and move the slider to 10 a.m.' },
      { q: "How do you send a classmate exactly the chart you are looking at?", a: "Use 'Copy link to this view' and paste the link: it stores every choice." },
      { q: "What does a faded cell in the Compare groups heat map mean?", a: "The group's difference from everyone is within the range of chance (smaller than about two standard errors)." },
    ],
    q6: [
      { q: "What share of all days are 'TV day at home' days, and how much TV do they include?", a: `${S.fmt(PR[6].share, 1)}% of days, with an average of ${S.hm(PR[6].tv * 60)} of TV. <a href="days.html?p=7">Open the profile</a>.` },
      { q: "Why do the profiles describe days and not people?", a: "Each person reports one day, and one person can have different kinds of days on different days. The profiles classify the reported days." },
      { q: "What does the 'Adjusted' view do?", a: "It shows each group's mix of days predicted at the same age, work status, family situation and other traits, to see what difference remains." },
    ],
    q7: [
      { q: "Turn this into a measurable question: 'Are students stressed?'", a: "For example: 'Among activities rated in the Well-Being Module, how stressful is education compared with other activities, and did it change between 2010-13 and 2021?' (Activities and feelings page)." },
      { q: "Write a finding sentence about sleep using the Trends page.", a: `For example: "Americans aged 15+ slept ${S.hm(c("sleep", 2025).mean)} on an average day in 2025, compared with ${S.hm(c("sleep", 2003).mean)} in 2003 (95% intervals do not overlap; BLS ATUS via the Social Ecology Lab ATUS Explorer)."` },
    ],
    q8: [
      { q: "On an average rated activity, how happy were Americans (0-6), and what share of rated activities were unpleasant (the U-index)?", a: `Happiness averaged ${wci(w("pd", "all", 1, "happy"))}. The strongest bad feeling outweighed happiness in ${S.fmt(w("pd", "all", 1, "uidx").est, 1)}% of rated activities: roughly one moment in six. <a href="wellbeing.html?m=uidx">See the U-index</a>.` },
      { q: "Which would you expect to change more from hour to hour: how happy someone feels, or where they put themselves on the 0-10 life ladder? Why does that matter?", a: "Momentary feelings change from hour to hour with what you are doing; the ladder is a judgment about your life that changes slowly. They answer different questions, and as module 11 shows, they can relate to income and education in different ways." },
      { q: "Why compare groups and activities rather than individual people's ratings?", a: "People use rating scales differently: some always answer at the ends. Averages over many people and many activities cancel out much of that answer style; one person's 6 might be another's 4." },
    ],
    q9: [
      { q: "Among states with at least 1,000 rated activities, which is the most stressed after adjustment, and which the least?", a: (() => { const r = Object.keys(S.STATES).map((f) => ({ f: Number(f), r: w("pd", "state", Number(f), "stress_adj") })).filter((x) => x.r && x.r.n >= 1000).sort((a, b) => b.r.est - a.r.est); const t = r[0], b = r[r.length - 1]; return `Most stressed: ${sname(t)}, ${wci(t.r)}. Least: ${sname(b)}, ${wci(b.r)}. The national average is ${S.fmt(w("pd", "all", 1, "stress").est, 2)}. <a href="wellbeing.html?m=stress&adj=1">Check the map</a>.`; })() },
      { q: "Which state tops the life-ladder ranking, and how many people is that based on? Which state tops it among states with at least 500 respondents?", a: (() => { const all = stRank("rs", "cantril"), big = stRank("rs", "cantril", 500); const a = all[0], b = big[0]; return `${sname(a)} tops the ranking at ${wci(a.r)}, but on only ${S.int(a.r.n)} people, so its interval is wide. Among larger states, ${sname(b)} leads at ${wci(b.r)} (${S.int(b.r.n)} people). The extremes of a ranking are often the smallest samples. <a href="wellbeing.html?m=cantril&tab=states">See the ranking</a>.`; })() },
      { q: "Is Minnesota's life-ladder score really higher than the nation's? What about Iowa's?", a: (() => { const u = w("rs", "all", 1, "cantril"), mn = w("rs", "state", 27, "cantril"), ia = w("rs", "state", 19, "cantril"); return `Minnesota: ${wci(mn)} against the U.S. ${S.fmt(u.est, 2)}, ${wdiff(mn, u) ? "a difference larger than its margin of error" : "within the margin of error"}. Iowa: ${wci(ia)}, ${wdiff(ia, u) ? "different beyond the margin of error" : "within the margin of error, although lower"}; Iowa rests on only ${S.int(ia.n)} people who answered the ladder.`; })() },
    ],
    q10: [
      { q: "Work is stressful. If you swap an hour of work for TV, what happens to stress, happiness and meaning? Is there a better swap?", a: (() => { const a = (k, o) => w("tb", "acat", k, o).est; const opts = [13, 19, 20, 17, 12].map((k) => ({ k, l: wlab("tb", "acat", k), m: a(k, "meaning"), h: a(k, "happy"), s: a(k, "stress") })).sort((p, q) => q.m + q.h - p.m - p.h); return `Work: stress ${S.fmt(a(1, "stress"), 2)}, happy ${S.fmt(a(1, "happy"), 2)}, meaning ${S.fmt(a(1, "meaning"), 2)}. TV: stress ${S.fmt(a(14, "stress"), 2)}, happy ${S.fmt(a(14, "happy"), 2)}, meaning ${S.fmt(a(14, "meaning"), 2)}: much less stress, a little more happiness, but less meaning. ${opts[0].l} (stress ${S.fmt(opts[0].s, 2)}, happy ${S.fmt(opts[0].h, 2)}, meaning ${S.fmt(opts[0].m, 2)}) and ${opts[1].l.toLowerCase()} (stress ${S.fmt(opts[1].s, 2)}, happy ${S.fmt(opts[1].h, 2)}, meaning ${S.fmt(opts[1].m, 2)}) lower stress as much and raise both happiness and meaning.`; })() },
      { q: "Which place has the highest average happiness, and which the lowest? Where does the commute fall?", a: (() => { const r = [...Array(13).keys()].map((i) => ({ l: wlab("tb", "loc", i + 1), r: w("tb", "loc", i + 1, "happy") })).filter((x) => x.r && x.r.n >= 300).sort((a, b) => b.r.est - a.r.est); const cm = w("tb", "acat", 2, "happy"), cmm = w("tb", "acat", 2, "meaning"); return `Highest: ${r[0].l.toLowerCase()} (${S.fmt(r[0].r.est, 2)}); lowest: ${r[r.length - 1].l.toLowerCase()} (${S.fmt(r[r.length - 1].r.est, 2)}). Commuting as an activity rates ${S.fmt(cm.est, 2)} for happiness and ${S.fmt(cmm.est, 2)} for meaning, among the lowest of all activities. <a href="wellbeing.html?m=happy&tab=context">See places</a>.`; })() },
      { q: "Who are people happiest with, and with whom are they least happy?", a: (() => { const L = { c_alone: "alone", c_spouse: "with a spouse or partner", c_kid: "with their own children", c_family: "with other family", c_friend: "with friends", c_cowork: "with coworkers, clients or customers", c_other: "with other people" }; const r = Object.keys(L).map((g) => ({ g, r: w("tb", g, 1, "happy") })).sort((a, b) => b.r.est - a.r.est); return `Happiest ${L[r[0].g]} (${S.fmt(r[0].r.est, 2)}); least happy ${L[r[r.length - 1].g]} (${S.fmt(r[r.length - 1].r.est, 2)}) and ${L[r[r.length - 2].g]} (${S.fmt(r[r.length - 2].r.est, 2)}). Activities differ by company, too: time with coworkers is mostly work.`; })() },
    ],
    q11: [
      { q: "How much higher is the life ladder in the top income group than in the bottom? And daily happiness?", a: (() => { const lo = w("rs", "incband", 1, "cantril"), hi = w("rs", "incband", 6, "cantril"), hl = w("pd", "incband", 1, "happy"), hh = w("pd", "incband", 6, "happy"); return `Life ladder: ${S.fmt(lo.est, 2)} (${wlab("rs", "incband", 1)}) against ${S.fmt(hi.est, 2)} (${wlab("rs", "incband", 6)}), a clear gap. Daily happiness: ${S.fmt(hl.est, 2)} against ${S.fmt(hh.est, 2)}: ${wdiff(hl, hh) ? (hh.est < hl.est ? "slightly lower at the top" : "slightly higher at the top") : "no real difference"}. Income goes with judging your life better, not with happier moments. <a href="wellbeing.html?m=cantril&gdim=incband">See it</a>.`; })() },
      { q: "Do people with graduate degrees report more or less stress than high school graduates? More or less fair or poor health?", a: (() => { const s2 = w("pd", "ed25", 2, "stress"), s5 = w("pd", "ed25", 5, "stress"), h2 = w("rs", "ed25", 2, "fairpoor"), h5 = w("rs", "ed25", 5, "fairpoor"); return `Stress: ${S.fmt(s5.est, 2)} with a graduate degree against ${S.fmt(s2.est, 2)} for high school graduates (${wdiff(s2, s5) ? "a real difference" : "within chance"}). Fair or poor health: ${S.fmt(h5.est, 1)}% against ${S.fmt(h2.est, 1)}%. More education goes with better health and a better life rating but somewhat more daily stress. <a href="wellbeing.html?m=stress&gdim=ed25">See it</a>.`; })() },
      { q: "Daily happiness is highest for people without a high school diploma. Give one composition explanation.", a: "Age: people without a diploma are, on average, much older (many finished school when diplomas were less common), and older adults report more happiness and less stress. Work also differs: graduate-degree holders are more often employed in long, demanding jobs. Compare the age groups on the same page to see the age gradient." },
    ],
  };
  Object.entries(Q).forEach(([id, qs]) => {
    const el = S.$(id);
    if (!el) return;
    el.innerHTML = `<b>Check yourself</b>${qs.map((x) => `<details class="ans"><summary>${x.q}</summary><div>${x.a}</div></details>`).join("")}<label class="cap" style="display:flex;gap:6px;align-items:center;font-weight:400"><input type="checkbox" data-done="${id}"> I finished this module</label>`;
  });
  /* well-being track tables */
  const cell = (r, u, d = 2, pct = false) => (r ? `<td class="n"${u && wdiff(r, u) ? ' style="font-weight:700"' : ""} title="95% CI ${S.fmt(r.est - 1.96 * r.se, d)} to ${S.fmt(r.est + 1.96 * r.se, d)}">${S.fmt(r.est, d)}${pct ? "%" : ""}</td>` : '<td class="n">n/a</td>');
  const MCOL = [["pd", "happy", "Happy", 2], ["pd", "meaning", "Meaningful", 2], ["pd", "stress", "Stressed", 2], ["pd", "uidx", "Unpleasant time", 1, true], ["rs", "cantril", "Life ladder (0-10)", 2], ["rs", "thrive", "Thriving", 1, true]];
  const head = (first) => `<tr><th>${first}</th>${MCOL.map((m) => `<th class="n">${m[2]}</th>`).join("")}<th class="n">People</th></tr>`;
  const mrow = (lab, g, l, bold) => `<tr${bold ? ' class="sel"' : ""}><td>${lab}</td>${MCOL.map(([s, o, , d, p]) => cell(w(s, g, l, o), g === "all" ? null : w(s, "all", 1, o), d, p)).join("")}<td class="n">${S.int(people(g, l))}</td></tr>`;
  if (S.$("wbmid")) {
    S.$("wbmid").innerHTML = `<div class="scroll"><table class="t">${head("Place")}
      ${mrow("Iowa", "state", 19)}${mrow("Illinois", "state", 17)}${mrow("Minnesota", "state", 27)}${mrow("Wisconsin", "state", 55)}
      ${mrow("West North Central (IA, MN, MO, KS, NE, ND, SD)", "div", 4)}${mrow("East North Central (IL, IN, MI, OH, WI)", "div", 3)}${mrow("United States", "all", 1, true)}</table></div>
      <p class="cap">Feelings 0-6 averaged over rated activities; unpleasant time = % of rated activities; life ladder asked in 2012, 2013 and 2021; thriving = ladder 9 or 10. Hover over a value for its 95% interval. Bold: different from the U.S. beyond the margin of error. Adjusted values and all other states: <a href="wellbeing.html?m=cantril&adj=1">Well-being, Where people live</a>.</p>`;
  }
  const fcol = [["happy", "Happy"], ["meaning", "Meaningful"], ["stress", "Stressed"]];
  const frows = (rows, g, ref) => rows.map(([l, lab]) => `<tr><td>${lab || wlab("tb", g, l)}</td>${fcol.map(([o]) => cell(w("tb", g, l, o), ref ? w("tb", ref[0], ref[1], o) : null)).join("")}</tr>`).join("");
  if (S.$("wbafter")) {
    S.$("wbafter").innerHTML = `<div class="scroll"><table class="t"><tr><th>Activity</th>${fcol.map((c2) => `<th class="n">${c2[1]}</th>`).join("")}</tr>
      ${frows([[1, "Working (for comparison)"], [14], [13], [19], [20], [12], [17], [15], [16]], "acat", ["all", 1])}</table></div>
      <p class="cap">Average rating (0-6) during a minute of each activity, all four years. Bold: different from the average over all rated time beyond the margin of error. Higher is better for happy and meaningful, lower for stressed.</p>`;
  }
  if (S.$("wbplace")) {
    S.$("wbplace").innerHTML = `<div class="scroll"><table class="t"><tr><th>Place</th>${fcol.map((c2) => `<th class="n">${c2[1]}</th>`).join("")}</tr>
      ${frows([[5], [8], [3], [4], [9], [10], [6], [1], [11], [12], [7], [13], [2]], "loc", ["all", 1])}
      <tr class="dom"><td colspan="4">For comparison: the commute (an activity)</td></tr>${frows([[2, "Commuting to and from work"]], "acat", ["all", 1])}</table></div>
      <p class="cap">Average rating during activities at each place (travel grouped by mode). Bold: different from the all-activity average beyond the margin of error.</p>`;
  }
  if (S.$("wbses")) {
    const SC = [["pd", "happy", "Happy", 2], ["pd", "stress", "Stressed", 2], ["rs", "cantril", "Life ladder", 2], ["rs", "suffer", "Struggling", 1, true], ["rs", "fairpoor", "Health fair or poor", 1, true]];
    const sr = (g, l) => `<tr><td>${wlab("pd", g, l)}</td>${SC.map(([s, o, , d, p]) => cell(w(s, g, l, o), w(s, "all", 1, o), d, p)).join("")}</tr>`;
    S.$("wbses").innerHTML = `<div class="scroll"><table class="t"><tr><th></th>${SC.map((m) => `<th class="n">${m[2]}</th>`).join("")}</tr>
      <tr class="dom"><td colspan="6">Family income</td></tr>${[1, 2, 3, 4, 5, 6].map((l) => sr("incband", l)).join("")}
      <tr class="dom"><td colspan="6">Education (people aged 25 and older)</td></tr>${[1, 2, 3, 4, 5].map((l) => sr("ed25", l)).join("")}
      <tr class="sel"><td>United States</td>${SC.map(([s, o, , d, p]) => cell(w(s, "all", 1, o), null, d, p)).join("")}</tr></table></div>
      <p class="cap">Struggling: life ladder 4 or below. Family income in nominal dollars from the CPS. Bold: different from the U.S. beyond the margin of error.</p>`;
  }
  /* response rates */
  const rr = RESP.filter((r) => r.rr != null);
  S.lineChart(S.$("resp"), [{ name: "Response rate", color: S.NAVY, pts: rr.map((r) => ({ x: r.sampyear, y: r.rr, tip: `${S.fmt(r.rr, 1)}%` })) }], { xs: rr.map((r) => r.sampyear), ylab: "Response rate (%)", h: 220, zero: true, title: "ATUS response rate by sample year" });

  /* progress */
  const KEY = "sel-atus-learn";
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const save = (o) => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* ignore */ } };
  function prog() {
    /* modules switched off by the admin drop out of the count for visitors */
    const QK = Object.keys(Q).filter((k) => S.isAdmin() || !S.isOff(`learn.html|module-${k.slice(1)}`));
    const o = load(), n = QK.filter((k) => o[k]).length;
    S.$("prog").innerHTML = `<b>Your progress:</b><div class="meter"><i style="width:${100 * n / Math.max(1, QK.length)}%;background:var(--navy)"></i></div><span>${n} of ${QK.length} modules</span>`;
    document.querySelectorAll("[data-done]").forEach((x) => { x.checked = !!o[x.dataset.done]; });
  }
  document.addEventListener("change", (e) => { const x = e.target.closest("[data-done]"); if (!x) return; const o = load(); o[x.dataset.done] = x.checked; save(o); prog(); });
  prog();
  const open = S.param("m");
  if (open) { const d = document.querySelector(`.module[data-m="${open}"]`); if (d) { d.open = true; d.scrollIntoView(); } }
  S.$("cap").innerHTML = S.caption("Answers to self-check questions are calculated from the same weighted estimates as the dashboard. Progress is stored only in your browser.");
})();
