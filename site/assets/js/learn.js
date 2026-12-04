/* Curriculum: self-check questions with answers computed from the site's data, and module progress. */
(async () => {
  "use strict";
  const S = window.SEL;
  let B, T, RESP, LX, PR;
  try { [B, T, RESP, LX, PR] = await Promise.all([S.base(), S.trends(), S.csv("response"), S.csv("lexicon"), S.csv("lpa_profiles")]); } catch (e) { S.fail(e); return; }
  const c = (k, t, did = 1, g = 1) => ((((T[k] || {})[did] || {})[g]) || {})[t];
  const lx = (lev, code) => LX.find((r) => r.lev === lev && r.code === code && r.per === 0 && r.sex === 0);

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
      { q: "A persona has 45 diaries. What should you do?", a: "Treat it with caution: intervals will be wide. Remove a filter, or use 2003-2025 instead of a single period, to get above 100 diaries." },
    ],
    q4: [
      { q: "Is this descriptive, exploratory or causal? 'Women spent more time on housework than men in 2025.'", a: "Descriptive: it states what is, without explaining why." },
      { q: "TV time rose for the nation. Name one composition explanation and one behavioral explanation.", a: "Composition: the population got older, and older people watch more TV. Behavior: people within each age group changed how much they watch. Split by age on Trends to see which dominates." },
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
  };
  Object.entries(Q).forEach(([id, qs]) => {
    const el = S.$(id);
    if (!el) return;
    el.innerHTML = `<b>Check yourself</b>${qs.map((x) => `<details class="ans"><summary>${x.q}</summary><div>${x.a}</div></details>`).join("")}<label class="cap" style="display:flex;gap:6px;align-items:center;font-weight:400"><input type="checkbox" data-done="${id}"> I finished this module</label>`;
  });
  /* response rates */
  const rr = RESP.filter((r) => r.rr != null);
  S.lineChart(S.$("resp"), [{ name: "Response rate", color: S.NAVY, pts: rr.map((r) => ({ x: r.sampyear, y: r.rr, tip: `${S.fmt(r.rr, 1)}%` })) }], { xs: rr.map((r) => r.sampyear), ylab: "Response rate (%)", h: 220, zero: true, title: "ATUS response rate by sample year" });

  /* progress */
  const KEY = "sel-atus-learn";
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const save = (o) => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* ignore */ } };
  function prog() {
    const o = load(), n = Object.keys(Q).filter((k) => o[k]).length;
    S.$("prog").innerHTML = `<b>Your progress:</b><div class="meter"><i style="width:${100 * n / 7}%;background:var(--navy)"></i></div><span>${n} of 7 modules</span>`;
    document.querySelectorAll("[data-done]").forEach((x) => { x.checked = !!o[x.dataset.done]; });
  }
  document.addEventListener("change", (e) => { const x = e.target.closest("[data-done]"); if (!x) return; const o = load(); o[x.dataset.done] = x.checked; save(o); prog(); });
  prog();
  const open = S.param("m");
  if (open) { const d = document.querySelector(`.module[data-m="${open}"]`); if (d) { d.open = true; d.scrollIntoView(); } }
  S.$("cap").innerHTML = S.caption("Answers to self-check questions are calculated from the same weighted estimates as the dashboard. Progress is stored only in your browser.");
})();
