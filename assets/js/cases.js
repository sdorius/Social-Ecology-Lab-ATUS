/* Use cases: guided research questions with deep links, hints and answers computed from the data. */
(async () => {
  "use strict";
  const S = window.SEL;
  let B, T, RH, FE, GR, AD, PS, YR, WB;
  try {
    [B, T, RH, FE, GR, AD, PS, YR, WB] = await Promise.all([S.base(), S.trends(), S.csv("rhythm"), S.csv("feelings"), S.csv("lpa_groups"), S.csv("lpa_adjusted"), S.featReady.then(() => (S.isOff("page:persona.html") ? [] : S.csv("persona"))).catch(() => []), S.csv("lpa_year"), S.csv("wb_est")]);
  } catch (e) { S.fail(e); return; }
  const c = (k, t, dim = "all", g = 1) => ((((T[k] || {})[B.D[dim].did] || {})[g]) || {})[t];
  const ci = (r, u = "") => `${S.fmt(r.mean - 1.96 * r.se, 0)}-${S.fmt(r.mean + 1.96 * r.se, 0)}${u}`;
  const apart = (a, b) => Math.abs(a.mean - b.mean) > 1.96 * Math.sqrt(a.se ** 2 + b.se ** 2);
  const rh = (dim, g) => RH.filter((r) => r.dim === dim && r.g === g).sort((a, b) => a.s - b.s);
  const peak = (rows, k, from = 0, to = 95) => rows.filter((r) => r.s >= from && r.s <= to).reduce((m, r) => (r[`sh${k}`] > m.v ? { v: r[`sh${k}`], s: r.s } : m), { v: -1, s: 0 });
  const pers = (per, race, sex, inc, reg, age) => PS.find((r) => r.per === per && r.race === race && r.sex === sex && r.inc === inc && r.reg === reg && r.age === age);
  const nm = (dim, g) => B.D[dim].groups.find((x) => x.g === g).label;
  const WIX = {};
  WB.forEach((r) => { WIX[`${r.src}|${r.gvar}|${r.level}|${r.outcome}`] = r; });
  const wv = (s, g, l, o) => WIX[`${s}|${g}|${l}|${o}`];
  const wl = (s, g, l) => String((WB.find((r) => r.src === s && r.gvar === g && r.level === l) || {}).levlab || "");
  const wd = (a, b) => a && b && Math.abs(a.est - b.est) > 1.96 * Math.sqrt(a.se ** 2 + b.se ** 2);

  /* ---- facts for answers ---- */
  const sl03 = c("sleep", 2003), sl25 = c("sleep", 2025);
  const fpW = (t) => c("foodprep", t, "sex", 2), fpM = (t) => c("foodprep", t, "sex", 1);
  const all = rh("all", 1), wk19 = rh("year", 2019), wk23 = rh("year", 2023), wkday = rh("day", 1);
  const dinner = peak(all, 3, 48, 72), lunch = peak(all, 3, 28, 44);
  const at10 = (rows) => rows[24].sh4;
  const tvA = (g) => c("tv", 9000, "age", g);
  const alone = (t, g) => c("alone", t, "age", g);
  const leis = (g) => c("p_leis", 9000, "inc", g), work = (g) => c("work", 9000, "inc", g);
  const happyRows = FE.filter((r) => r.lev === 1 && r.wave === 0 && r.n >= 300).sort((a, b) => b.est_happy - a.est_happy);
  const stressRows = FE.filter((r) => r.lev === 1 && r.wave === 0 && r.n >= 300).sort((a, b) => b.est_stress - a.est_stress);
  const lc = (s) => (s || "").toLowerCase();
  const gInc = GR.filter((r) => r.dim === "g_inc").sort((a, b) => a.g - b.g), aInc = AD.filter((r) => r.var === "r_inc").sort((a, b) => a.g - b.g);
  const stSleep = Object.keys(S.STATES).map((f) => ({ f: Number(f), r: c("sleep", 9000, "state", Number(f)) })).filter((x) => x.r).sort((a, b) => b.r.mean - a.r.mean);
  const ex = (g) => c("exercise", 9000, "educ", g);
  /* TV change: overall vs average within-age change (2003 age shares) */
  const tvChg = c("tv", 2025).mean - c("tv", 2003).mean;
  const w03 = B.D.age.groups.map((g) => c("tv", 2003, "age", g.g).n), wsum = w03.reduce((t, v) => t + v, 0);
  const within = B.D.age.groups.reduce((t, g, i) => t + (c("tv", 2025, "age", g.g).mean - c("tv", 2003, "age", g.g).mean) * w03[i] / wsum, 0);
  const pa = pers(2, 2, 2, 1, 3, 2), pb = pers(2, 3, 2, 4, 0, 2);
  const yr = (y) => YR.find((r) => r.year === y);
  const wf19 = yr(2019), wf = YR.filter((r) => r.year >= 2021);
  const wfAvg = (k) => wf.reduce((t, r) => t + r[`pp${k}`], 0) / wf.length;

  await S.featReady;
  const ALLCASES = [
    { id: "B1", level: "Beginner", feat: "Trends", title: "Are Americans sleeping more?",
      why: "Sleep is one of the few activities everyone does. Has the nation's average night changed in two decades?",
      steps: [`Open <a href="trends.html?m=sleep&mode=mean&dim=all">Trends: Sleeping, everyone</a>.`, "Hover over (or tap) 2003 and 2025 to read the values.", "Switch the scale to <b>Change since 2003</b>.", "Then split by <b>Age group</b>: is the change the same for every age?"],
      q: "How much did average sleep change from 2003 to 2025, and is the change bigger than chance?",
      a: `From ${S.hm(sl03.mean)} to ${S.hm(sl25.mean)}, a change of ${S.fmt(sl25.mean - sl03.mean, 0)} minutes. The 95% intervals (${ci(sl03)} and ${ci(sl25)} minutes) ${apart(sl03, sl25) ? "do not overlap much, so the change is larger than chance" : "overlap, so the change could be chance"}. Note 2020: sleep stepped up from 2019 to 2020 and stayed at the higher level through 2025.`,
      think: "What might explain more sleep: fewer commutes, more remote work, an older population? Which could you check on this site?" },
    { id: "B2", level: "Beginner", feat: "Compare groups", title: "Men in the kitchen",
      why: "Who cooks at home has been shifting. How much more time do men spend making meals than a generation ago?",
      steps: [`Open <a href="groups.html?dim=sex&dom=Spotlight%20activity&t=9000&a=sex:1&b=sex:2&gm=foodprep">Compare groups: by sex</a>.`, "In the heat map, find the Food preparation and cleanup column.", "Scroll to <b>The gap between two groups over time</b>: A = Men, B = Women, activity = Food preparation and cleanup.", "Read both lines: which group changed more since 2003?"],
      q: "How much time did men spend on food preparation in 2003 and in 2025, and what share of men cooked on a given day?",
      a: `Men spent ${S.hm(fpM(2003).mean)} a day on food preparation and cleanup in 2003 and ${S.hm(fpM(2025).mean)} in 2025; the share of men who did any went from ${S.fmt(fpM(2003).pt, 0)}% to ${S.fmt(fpM(2025).pt, 0)}%. Women went from ${S.hm(fpW(2003).mean)} to ${S.hm(fpW(2025).mean)}, so the gap fell from ${S.fmt(fpW(2003).mean - fpM(2003).mean, 0)} to ${S.fmt(fpW(2025).mean - fpM(2025).mean, 0)} minutes.`,
      think: "Try Housework (cleaning, laundry) and Caring for household children the same way. Which tasks are converging fastest, and what might explain the difference?" },
    { id: "B3", level: "Beginner", feat: "Persona builder", title: "A day in the life of a persona",
      why: "Averages for 'everyone' hide large differences. Build a persona and compare.",
      steps: [`Open the <a href="persona.html?a=2.2.1.3.2&cmp=b&b=3.2.4.0.2&per=2">Persona builder</a> with persona A = White women aged 25-64 in the bottom income quarter in the South, and B = Black women aged 25-64 in the top income quarter, 2021-2025.`, "Check both reliability badges.", "Compare the two 24-hour bars and read <b>What stands out</b>.", "Now change one filter at a time (for example income only). Which filter changes the picture most?"],
      q: "Which persona spends more time working, and by how much? How many diaries support each?",
      a: pa && pb && pa.n >= 30 && pb.n >= 30 ? `Persona A works ${S.hm(pa.m_p_work)} a day on average and persona B ${S.hm(pb.m_p_work)} (all days, including days off). A rests on ${S.int(pa.n)} diaries, B on ${S.int(pb.n)}. Changing income alone shows how much of the gap follows income rather than race.` : "One of the personas has too few diaries in 2021-2025; switch to 2003-2025.",
      think: "A persona's average is not a person. What differences within each persona would you expect?" },
    { id: "B4", level: "Beginner", feat: "Daily rhythm", title: "When does America eat dinner?",
      why: "Meal times say a lot about the rhythm of work and family life.",
      steps: [`Open <a href="rhythm.html?a=all:1&b=day:2&act=3&t=56">Daily rhythm</a> with Everyone and weekend days, following Eating and drinking.`, "Find the evening peak in the line chart.", "Move the slider to 6:00 p.m. and compare A and B."],
      q: "At what time is the largest share of Americans eating in the evening, and what share is it?",
      a: `The evening peak is at ${S.clock(dinner.s * 15)}, when ${S.fmt(dinner.v, 0)}% of people are eating; the midday peak is at ${S.clock(lunch.s * 15)} (${S.fmt(lunch.v, 0)}%).`,
      think: "Compare employed and not employed people, or 18-24 and 75+. Whose dinner is earliest?" },
    { id: "I1", level: "Intermediate", feat: "Daily rhythm", title: "Did the pandemic change the workday?",
      why: "Remote work spread after 2020. Does the time-of-day pattern of work show it?",
      steps: [`Open <a href="rhythm.html?a=year:2019&b=year:2023&act=4&t=24">Daily rhythm</a>: A = 2019, B = 2023, follow Work.`, "Move the slider to 10:00 a.m.", `Now open <a href="days.html?p=3">Kinds of days</a> and look at the share of work-focused days over time.`, `Finally open <a href="trends.html?m=travel&dim=all">Trends: Travel</a>.`],
      q: "Did the share working at 10 a.m. change between 2019 and 2023? What happened to work-focused days and to travel?",
      a: `${S.fmt(at10(wk19), 1)}% of people were working at 10 a.m. in 2019 and ${S.fmt(at10(wk23), 1)}% in 2023. Work-focused days (long work, little travel) were ${S.fmt(wf19.pp3, 1)}% of days in 2019 and averaged ${S.fmt(wfAvg(3), 1)}% in 2021-2025, while out-and-about work days went from ${S.fmt(wf19.pp1, 1)}% to ${S.fmt(wfAvg(1), 1)}%. Travel fell from ${S.fmt(c("travel", 2019).mean, 0)} to ${S.fmt(c("travel", 2023).mean, 0)} minutes a day.`,
      think: "The ATUS summary files used here don't record where people worked. What pattern would you expect if remote work were the main cause?" },
    { id: "I2", level: "Intermediate", feat: "Compare groups", title: "Screen time across the life course",
      why: "Is TV a young person's habit or an older person's habit?",
      steps: [`Open <a href="groups.html?dim=age&dom=Spotlight%20activity&t=9000">Compare groups by age</a> and read the Watching TV column.`, "Look at Computer use for leisure and Playing games in the same rows.", `Open <a href="trends.html?m=tv&dim=age">Trends: TV by age</a>. Which age groups changed most?`],
      q: "How much more TV do people aged 75+ watch than people aged 18-24 (2003-2025)? Do games and computer use show the opposite age pattern?",
      a: `People 75+ average ${S.hm(tvA(8).mean)} of TV a day versus ${S.hm(tvA(2).mean)} for 18-24 year-olds. Games run the other way: ${S.fmt(c("games", 9000, "age", 2).mean, 0)} minutes for 18-24 versus ${S.fmt(c("games", 9000, "age", 8).mean, 0)} for 75+.`,
      think: "Streaming and phones are hard to classify in a diary. How might measurement explain some of these patterns?" },
    { id: "I3", level: "Intermediate", feat: "Trends", title: "A lonelier America?",
      why: "Writers talk of a loneliness epidemic. Time spent alone is one (imperfect) measure.",
      steps: [`Open <a href="trends.html?m=alone&dim=age&g=2.5.8">Trends: Time alone, by age</a> (18-24, 45-54, 75+).`, "Switch to <b>Change since 2003</b>.", `Open <a href="trends.html?m=friends&dim=age&g=2.5.8">Time with friends</a> for the same groups.`],
      q: "How did time alone change for 18-24-year-olds from 2003 to 2025, compared with people 75+?",
      a: `18-24: ${S.hm(alone(2003, 2).mean)} in 2003 to ${S.hm(alone(2025, 2).mean)} in 2025 (${S.fmt(alone(2025, 2).mean - alone(2003, 2).mean, 0)} min). 75+: ${S.hm(alone(2003, 8).mean)} to ${S.hm(alone(2025, 8).mean)} (${S.fmt(alone(2025, 8).mean - alone(2003, 8).mean, 0)} min). Young people's time alone grew from a lower base; check the bands for 2025, which rest on smaller samples.`,
      think: "Time alone is not the same as loneliness. What would you need to know to talk about loneliness?" },
    { id: "I4", level: "Intermediate", feat: "Compare groups", title: "Do richer people have more free time?",
      why: "Leisure is sometimes called a luxury good. Is it?",
      steps: [`Open <a href="groups.html?dim=inc&dom=BLS%20major%20category&t=9000">Compare groups by income</a> and read Leisure and sports and Working.`, `Then open <a href="days.html">Kinds of days</a>, choose <b>Explore the profiles by people and places</b>, pick family income and compare <b>Mix of days in each group</b> with <b>Adjusted for other traits</b>.`, "Does the income gap in leisure-centered days shrink once work and age are held equal?"],
      q: "Which income quarter has more leisure, and how does work time differ?",
      a: `Bottom quarter: ${S.hm(leis(1).mean)} of leisure and ${S.hm(work(1).mean)} of work per day. Top quarter: ${S.hm(leis(4).mean)} of leisure and ${S.hm(work(4).mean)} of work (2003-2025, all ages, all days). Lower-income groups have more leisure, but they also work fewer hours, partly because more are retired, students or not employed.`,
      think: "How would you separate the effect of income from the effect of employment with the tools here? (Hint: Kinds of days has an adjusted view.)" },
    { id: "I5", level: "Intermediate", feat: "States", title: "Which states sleep the most?",
      why: "Rankings are fun, but are the top and bottom really different?",
      steps: [`Open <a href="places.html?m=sleep&mode=mean&t=9000">States: Sleeping, 2003-2025</a>.`, "Look at the top and bottom of the ranking and their intervals.", "Click the top state to open its profile.", "Switch to <b>Change: 2021-2025 minus 2003-2019</b>."],
      q: "Which states rank highest and lowest for sleep? Are their intervals clearly apart from the national value?",
      a: `Highest: ${S.STATES[stSleep[0].f].name} (${S.hm(stSleep[0].r.mean)}, interval ${ci(stSleep[0].r)} min). Lowest: ${S.STATES[stSleep[stSleep.length - 1].f].name} (${S.hm(stSleep[stSleep.length - 1].r.mean)}, interval ${ci(stSleep[stSleep.length - 1].r)}). National: ${S.hm(c("sleep", 9000).mean)}. Many middle-ranked states cannot be told apart.`,
      think: "With 51 states, a few will look different by chance. How many states would you expect to fall outside the national interval by chance alone?" },
    { id: "I6", level: "Intermediate", feat: "Activities and feelings", title: "What makes people happy?",
      why: "The Well-Being Module lets us ask which activities feel best.",
      steps: [`Open <a href="activities.html?feel=happy">Activities and feelings</a> and scroll to How did people feel?`, "Read the ranking for Happy, then switch to Stressed and Meaningful.", "Look at the scatter: which activities are happy but stressful?"],
      q: "Which broad activity is rated happiest and which most stressful?",
      a: `Happiest (broad categories with 300+ ratings): ${lc(happyRows[0].label)} (${S.fmt(happyRows[0].est_happy, 2)} of 6); least happy: ${lc(happyRows[happyRows.length - 1].label)} (${S.fmt(happyRows[happyRows.length - 1].est_happy, 2)}). Most stressful: ${lc(stressRows[0].label)} (${S.fmt(stressRows[0].est_stress, 2)}). Personal care here is mostly health-related self-care and private activities, because sleep and grooming were never rated; the next most stressful is ${lc(stressRows[1].label)} (${S.fmt(stressRows[1].est_stress, 2)}).`,
      think: "People choose their activities. Does an activity make people happy, or do happy people choose it?" },
    { id: "A1", level: "Advanced", feat: "Kinds of days", title: "Income and the TV day at home",
      why: "TV-at-home days are more common in some income groups than others. Is that income itself, or age, health and work status that travel with income?",
      steps: [`Open <a href="days.html?g=g_inc&p=7">Kinds of days</a>, characteristic = Family income.`, "Read the mix of days for the bottom and top quarters.", "Switch to <b>Adjusted for other traits</b>.", "Compare the share of TV-at-home days (profile 7) raw and adjusted."],
      q: "By how much does the bottom-top income gap in TV-at-home days shrink after adjustment?",
      a: gInc.length >= 4 && aInc.length >= 4 ? `Raw: ${S.fmt(gInc[0].row7, 1)}% of bottom-quarter days vs ${S.fmt(gInc[3].row7, 1)}% of top-quarter days (gap ${S.fmt(gInc[0].row7 - gInc[3].row7, 1)} points). Adjusted: ${S.fmt(aInc[0].a7, 1)}% vs ${S.fmt(aInc[3].a7, 1)}% (gap ${S.fmt(aInc[0].a7 - aInc[3].a7, 1)}). Much of the raw gap runs through age, work status and household; a smaller gap remains.` : "See the page.",
      think: "Adjustment holds measured traits constant. What unmeasured differences (health, wealth, neighborhood) could explain the remaining gap?" },
    { id: "A2", level: "Advanced", feat: "Trends", title: "Aging or watching? Decomposing the TV trend",
      why: "The population got older, and older people watch the most TV. Yet national TV time was about the same in 2025 as in 2003. Did people change, or only the age mix?",
      steps: [`Open <a href="trends.html?m=tv&dim=age&view=chg&all=1">Trends: TV by age, change since 2003, with Everyone</a>.`, "Note the overall change and the change within each age group.", "If within-age changes are small but the overall change is large, composition is doing the work."],
      q: "Compare the overall change in TV time (2003-2025) with the average change within age groups (holding the 2003 age mix fixed). What does the difference tell you?",
      a: `Overall change: ${S.fmt(tvChg, 1)} minutes. Average within-age change (2003 age weights, approximated by diary counts): ${S.fmt(within, 1)} minutes. The difference (${S.fmt(tvChg - within, 1)} minutes) is roughly the part due to the changing age mix. This is a simple version of a Kitagawa decomposition.`,
      think: "Which other compositional changes (education, employment, living alone) could you check the same way?" },
    { id: "A3", level: "Advanced", feat: "Trends", title: "Exercise: who does it, and for how long?",
      why: "An average can mislead when most people do none of an activity.",
      steps: [`Open <a href="trends.html?m=exercise&mode=pt&dim=educ">Trends: Exercise, % doing it, by education</a>.`, "Switch the measure to <b>Average minutes among those who did it</b>.", "Then to <b>Average minutes per day (everyone)</b>."],
      q: "Do college graduates exercise longer, or are they just more likely to exercise at all?",
      a: `2003-2025, graduate degree: ${S.fmt(ex(5).pt, 0)}% exercise on a given day, ${S.hm(ex(5).mean / (ex(5).pt / 100))} when they do. Less than high school: ${S.fmt(ex(1).pt, 0)}%, ${S.hm(ex(1).mean / (ex(1).pt / 100))} when they do. The education gap is in whether people exercise at all: among people who did exercise that day, those with less schooling exercised as long or longer.`,
      think: "Why might people with less schooling exercise less often but longer when they do? What kinds of exercise or physical activity might differ?" },
    { id: "A4", level: "Advanced", feat: "Daily rhythm", title: "Mini-study: write a finding",
      why: "Bring it together: a question, evidence, uncertainty, alternatives.",
      steps: [`Open <a href="rhythm.html">Daily rhythm</a> and, in the panel <b>What are people doing at …?</b>, pick <b>Build a profile</b> for both sides. Make the two profiles differ in exactly one trait (for example sex) and keep the others the same.`, "Check the diary count under each profile; if either is under 100, widen it (set a filter to Any).", "Pick an activity, find the hour with the largest gap between the profiles, then check the broader groups on Trends or Compare groups.", "Use the worksheet below to write your finding sentence and one alternative explanation."],
      q: "Write one finding sentence with a number, its uncertainty, the population and the years, plus the link to your view.",
      a: "Self-assessed. A strong answer: names both profiles and the years; gives both values and whether the difference exceeds its margin of error; mentions the diary count; offers at least one alternative explanation (composition, confounding, measurement); and links the exact view.",
      think: "Swap with a classmate: can they reproduce your number from your link?" },
    { id: "B5", level: "Beginner", feat: "Well-being", title: "Where are Americans most stressed, least happy, most satisfied?",
      why: "Public health starts with place. Do states differ in how people feel, and how much?",
      steps: [`Open <a href="wellbeing.html?m=stress&tab=states">Well-being: Stressed</a> and choose the <i>Where people live</i> tab.`, "Read the map and the ranking. Hover over the top and bottom states to see their intervals and number of ratings.", `Repeat for <a href="wellbeing.html?m=happy">Happy</a> and the <a href="wellbeing.html?m=cantril">Life ladder</a>.`],
      q: "Name the most and least stressed state, the happiest and least happy, and the state with the highest life ladder. How many of these extremes have intervals that overlap the national value?",
      a: (() => { const one = (src, o) => { const r = Object.keys(S.STATES).map((f) => ({ f: Number(f), r: wv(src, "state", Number(f), o) })).filter((x) => x.r).sort((p, q) => q.r.est - p.r.est); return [r[0], r[r.length - 1]]; }; const s = one("pd", "stress"), h = one("pd", "happy"), c = one("rs", "cantril"); const u = (src, o) => wv(src, "all", 1, o); const ov = [[s[0], "pd", "stress"], [s[1], "pd", "stress"], [h[0], "pd", "happy"], [h[1], "pd", "happy"], [c[0], "rs", "cantril"]].filter(([x, src, o]) => !wd(x.r, u(src, o))).length; const L = (x, d = 2) => `${S.STATES[x.f].name} (${S.fmt(x.r.est, d)}, n = ${S.int(x.r.n)})`; return `Most stressed: ${L(s[0])}; least: ${L(s[1])}. Happiest: ${L(h[0])}; least happy: ${L(h[1])}. Highest life ladder: ${L(c[0])}. ${ov} of these five ${ov === 1 ? "has an interval that overlaps" : "have intervals that overlap"} the national value. Feelings are counted per rated activity (about three per person), the ladder per person, so small states rest on few people.`; })(),
      think: "Why are the extremes of a ranking so often small states? What would happen to their rank with twice the sample?" },
    { id: "I7", level: "Intermediate", feat: "Well-being", title: "Close to home: Iowa, Illinois, Minnesota and Wisconsin",
      why: "Many students come from the Upper Midwest. How does the region feel compared with the rest of the country?",
      steps: [`Open <a href="learn.html?m=9">Curriculum module 9</a> and read the Upper Midwest table.`, `Then open <a href="wellbeing.html?m=cantril&adj=1">Well-being: Life ladder, adjusted</a> and find the four states in the ranking.`, "Switch between As observed and Adjusted: does a state's position change?"],
      q: "Which of Iowa, Illinois, Minnesota and Wisconsin differ from the nation beyond the margin of error, on which measures?",
      a: (() => { const ms = [["pd", "happy", "happiness"], ["pd", "meaning", "meaning"], ["pd", "stress", "stress"], ["rs", "cantril", "life ladder"], ["rs", "thrive", "thriving"]]; const st = [[19, "Iowa"], [17, "Illinois"], [27, "Minnesota"], [55, "Wisconsin"]]; return st.map(([f, n]) => { const d = ms.filter(([s, o]) => wd(wv(s, "state", f, o), wv(s, "all", 1, o))).map(([s, o, l]) => `${l} ${wv(s, "state", f, o).est > wv(s, "all", 1, o).est ? "higher" : "lower"} (${S.fmt(wv(s, "state", f, o).est, o === "thrive" ? 1 : 2)} vs ${S.fmt(wv(s, "all", 1, o).est, o === "thrive" ? 1 : 2)})`); return `<b>${n}:</b> ${d.length ? d.join("; ") : "no measure differs beyond the margin of error"}.`; }).join(" ") + " Everything else is within chance of the national value."; })(),
      think: "Iowa's sample is much smaller than Illinois'. If two states have the same true value, which is more likely to appear at an extreme of the ranking?" },
    { id: "I8", level: "Intermediate", feat: "Well-being", title: "After work: TV, or something else?",
      why: "Lower stress is not the same as more happiness. What is the best way to spend an evening?",
      steps: [`Open <a href="wellbeing.html?m=stress">Well-being: Stressed</a> and read the <i>By activity</i> tab.`, "Switch the measure to Happy, then Meaningful, and follow Working, Watching TV, Socializing and Sports."],
      q: "Compared with working, how do TV and sports or exercise rate on stress, happiness and meaning?",
      a: (() => { const a = (k, o) => S.fmt(wv("tb", "acat", k, o).est, 2); return `Working: stress ${a(1, "stress")}, happy ${a(1, "happy")}, meaning ${a(1, "meaning")}. TV: stress ${a(14, "stress")}, happy ${a(14, "happy")}, meaning ${a(14, "meaning")}. Sports and exercise: stress ${a(19, "stress")}, happy ${a(19, "happy")}, meaning ${a(19, "meaning")}. TV removes the stress of work but adds little happiness and loses meaning; exercise (and socializing, ${a(13, "happy")} happy, ${a(13, "meaning")} meaning) removes the stress and adds both.`; })(),
      think: "People who exercise after work may be healthier or have more free time to begin with. How would you design a study to find out whether exercise itself changes how the evening feels?" },
    { id: "I9", level: "Intermediate", feat: "Well-being", title: "Places that feel good, places that don't",
      why: "Hospitals, clinics and workplaces are places too. Where do people feel best and worst?",
      steps: [`Open <a href="wellbeing.html?m=happy&tab=context">Well-being: Happy</a> and read the <i>Place</i> chart.`, "Switch to Stressed and Meaningful.", "Compare the workplace and the commute with places of worship, the outdoors and the gym."],
      q: "Which three places rate highest for happiness, and how do the workplace and public transit compare?",
      a: (() => { const r = [...Array(13).keys()].map((i) => ({ l: wl("tb", "loc", i + 1), r: wv("tb", "loc", i + 1, "happy"), s: wv("tb", "loc", i + 1, "stress") })).filter((x) => x.r && x.r.n >= 300).sort((p, q) => q.r.est - p.r.est); const wp = wv("tb", "loc", 2, "happy"), bus = wv("tb", "loc", 13, "happy"); return `Highest: ${r.slice(0, 3).map((x) => `${x.l.toLowerCase()} (${S.fmt(x.r.est, 2)})`).join(", ")}. The workplace rates ${S.fmt(wp.est, 2)} for happiness with stress ${S.fmt(wv("tb", "loc", 2, "stress").est, 2)}, and bus, train or other transport ${S.fmt(bus.est, 2)}, both near the bottom.`; })(),
      think: "People choose where to go, and the activity differs by place (worship, socializing, exercise). Is it the place or what people do there? How could a hospital use this kind of information for its staff or patients?" },
    { id: "A5", level: "Advanced", feat: "Well-being", title: "Does money buy happiness? Income, school and two kinds of well-being",
      why: "Many health careers mean long training and higher incomes. What does that tend to go with?",
      steps: [`Open <a href="wellbeing.html?m=happy&gdim=incband">Well-being: Happy by family income</a> (the <i>Groups and profiles</i> tab).`, "Switch the measure to Stressed, Life ladder, Struggling and Health fair or poor, keeping income.", "Change Group by to Education (25+) and repeat. Then group by Age."],
      q: "Describe how income relates to daily happiness and to the life ladder, and how education relates to daily stress. What could explain the education pattern besides education itself?",
      a: (() => { const lo = wv("rs", "incband", 1, "cantril"), hi = wv("rs", "incband", 6, "cantril"), hl = wv("pd", "incband", 1, "happy"), hh = wv("pd", "incband", 6, "happy"), s2 = wv("pd", "ed25", 2, "stress"), s5 = wv("pd", "ed25", 5, "stress"); return `Life ladder rises steadily with income, from ${S.fmt(lo.est, 2)} (under $25k) to ${S.fmt(hi.est, 2)} ($150k+), while daily happiness barely moves (${S.fmt(hl.est, 2)} to ${S.fmt(hh.est, 2)}). Stress is ${S.fmt(s5.est, 2)} for graduate-degree holders against ${S.fmt(s2.est, 2)} for high school graduates. Explanations other than schooling: age (less-educated groups are older, and older people report less stress), employment and demanding jobs, and income itself.`; })(),
      think: "Write one sentence a pre-med advisor could honestly tell a student about income, education and well-being, without implying cause." },
    /* Build your best day is turned off for now (2026-12-08); restore A6 with the page.
    { id: "A6", level: "Advanced", feat: "Build your best day", title: "Design your best day, then critique it",
      why: "Turn the data into a plan for your own life, and judge how much the plan can be trusted.",
      steps: [`Open <a href="bestday.html">Build your best day</a>. Set your circumstances (for example, age 15-34).`, "Spend the budget the way you would choose. Note what you gave up.", "Read what the closest real days look like: activities, hours, company, places and moves.", "Read the 'Read with care' box."],
      q: "Write three habits suggested by your matched lifestyle and, for each, one reason the association might not hold for you.",
      a: "Self-assessed. A strong answer names concrete habits from the charts (for example, more time with friends in the evening, exercise on more days a week, less TV after work), each with a number, and gives a specific alternative explanation for each: health, income, job flexibility, personality or answer style, or the fact that each person reported only one day.",
      think: "The budget stops you from asking for a perfect day. Why is that a more realistic way to think about well-being than maximizing every feeling?" }, */
  ];
  /* admin switches: visitors see only use cases that are on; a signed-in admin sees all, with switches */
  const FEATPAGE = { Trends: "trends.html", "Compare groups": "groups.html", "Persona builder": "persona.html", "Daily rhythm": "rhythm.html", States: "places.html", "Activities and feelings": "activities.html", "Kinds of days": "days.html", "Well-being": "wellbeing.html", "Build your best day": "bestday.html" };
  /* a use case also goes when the page it teaches is turned off */
  const caseOff = (x) => S.isOff(`case:${x.id}`) || (FEATPAGE[x.feat] && S.isOff(`page:${FEATPAGE[x.feat]}`));
  const CASES = S.isAdmin() ? ALLCASES : ALLCASES.filter((x) => !caseOff(x));

  const KEY = "sel-atus-cases";
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const save = (o) => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* ignore */ } };
  const st = { level: S.param("level") || "All", feat: "All" };
  const LV = ["All", "Beginner", "Intermediate", "Advanced"], FT = ["All", ...new Set(CASES.map((x) => x.feat))];
  S.seg(S.$("level"), LV.map((v) => ({ v, label: v })), st.level, (v) => { st.level = v; list(); });
  S.seg(S.$("feat"), FT.map((v) => ({ v, label: v === "All" ? "All pages" : v })), st.feat, (v) => { st.feat = v; list(); });
  const tagc = { Beginner: "b", Intermediate: "i", Advanced: "a" };
  /* cards start folded (title, why, question); remember which ones a student opened, and open one named in the address */
  const OPEN = new Set();
  let JUMP = null;
  { const h = /^#case-(\w+)$/.exec(window.location.hash); if (h) { OPEN.add(h[1]); JUMP = h[1]; } }
  document.addEventListener("toggle", (e) => { const d = e.target; if (d.matches && d.matches("details.casego")) { if (d.open) OPEN.add(d.dataset.open); else OPEN.delete(d.dataset.open); } }, true);
  function list() {
    const done = load();
    S.$("list").innerHTML = CASES.filter((x) => (st.level === "All" || x.level === st.level) && (st.feat === "All" || x.feat === st.feat)).map((x) => `
      <article class="case${done[x.id] ? " done" : ""}" id="case-${x.id}" data-feat="case:${x.id}" data-feat-label="Use case ${x.id}: ${S.esc(x.title)}">
        <div class="ctl" style="justify-content:space-between"><span><span class="tag ${tagc[x.level]}">${x.id} · ${x.level}</span> <span class="tag">${S.esc(x.feat)}</span></span>${done[x.id] ? '<span class="tag b">Done ✓</span>' : ""}</div>
        <h3>${S.esc(x.title)}</h3>
        <p class="cap" style="font-size:14px">${x.why}</p>
        <p class="q">Question: ${x.q}</p>
        <details class="casego" data-open="${x.id}"${OPEN.has(x.id) ? " open" : ""}><summary><span class="go-closed">Start this use case (${x.steps.length} steps)</span><span class="go-open">Hide the steps</span></summary>
          <ol>${x.steps.map((s) => `<li>${s}</li>`).join("")}</ol>
          <details class="ans"><summary>Hint</summary><div>Look at the value <i>and</i> its interval or diary count before you answer. ${x.level !== "Beginner" ? "Ask what else differs between the groups." : ""}</div></details>
          <details class="ans"><summary>Check your answer</summary><div>${x.a}</div></details>
          <details class="ans"><summary>Think further</summary><div>${x.think}</div></details>
        </details>
        <label class="cap" style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-case="${x.id}" ${done[x.id] ? "checked" : ""}> I completed this use case</label>
      </article>`).join("");
    S.applyFeatures();
    if (JUMP) { const el = document.getElementById(`case-${JUMP}`); JUMP = null; if (el) setTimeout(() => el.scrollIntoView({ block: "start" }), 50); }
    prog();
  }
  function prog() {
    const done = load(), n = CASES.filter((x) => done[x.id]).length;
    const lvl = (l) => CASES.filter((x) => x.level === l).every((x) => done[x.id]);
    const badges = [lvl("Beginner") ? "Explorer" : null, lvl("Intermediate") ? "Analyst" : null, lvl("Advanced") ? "Researcher" : null].filter(Boolean);
    S.$("prog").innerHTML = `<b>Your progress:</b><div class="meter"><i style="width:${100 * n / CASES.length}%;background:var(--navy)"></i></div><span>${n} of ${CASES.length} use cases</span>${badges.map((b) => `<span class="tag i">${b} badge</span>`).join(" ")}`;
  }
  document.addEventListener("change", (e) => {
    const x = e.target.closest("[data-case]");
    if (!x) return;
    const o = load(); o[x.dataset.case] = x.checked; save(o); list();
  });
  /* worksheet */
  const WK = "sel-atus-worksheet";
  const ws = (() => { try { return JSON.parse(localStorage.getItem(WK)) || {}; } catch (e) { return {}; } })();
  document.querySelectorAll("[data-ws]").forEach((i) => { i.value = ws[i.dataset.ws] || ""; i.style.width = "100%"; i.addEventListener("input", () => { ws[i.dataset.ws] = i.value; try { localStorage.setItem(WK, JSON.stringify(ws)); } catch (e) { /* ignore */ } }); });
  S.$("wsdl").addEventListener("click", () => {
    const lines = [...document.querySelectorAll("[data-ws]")].map((i) => `${i.parentElement.firstChild.textContent.trim()}\n${i.value}\n`);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([`ATUS Explorer investigation worksheet\n\n${lines.join("\n")}`], { type: "text/plain" }));
    a.download = "atus_worksheet.txt";
    a.click();
  });
  S.$("wsclear").addEventListener("click", () => { document.querySelectorAll("[data-ws]").forEach((i) => { i.value = ""; ws[i.dataset.ws] = ""; }); try { localStorage.removeItem(WK); } catch (e) { /* ignore */ } });
  list();
  S.$("cap").innerHTML = S.caption("Answers are calculated in your browser from the dashboard's published estimates. Progress and worksheet entries are stored only in your browser.");
})();
