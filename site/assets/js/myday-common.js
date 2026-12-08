/* Shared by My day (mine.js) and Compare your day (compare.js): the eight big
   categories, the "about you" questions, and the diary saved in this browser only. */
(() => {
  "use strict";
  const S = window.SEL;
  const CAT = [
    null,
    { k: 1, label: "Sleep", ex: "sleeping, trying to sleep", c: "#243f60", acts: [1] },
    { k: 2, label: "Meals and personal care", ex: "eating, showering, getting dressed", c: "#c4a447", acts: [2, 3] },
    { k: 3, label: "Work", ex: "a paid job, including work at home", c: "#9c4a33", acts: [4] },
    { k: 4, label: "School and homework", ex: "classes, studying, homework", c: "#6e5a99", acts: [5] },
    { k: 5, label: "Housework and errands", ex: "cooking, cleaning, laundry, shopping, appointments", c: "#3b8273", acts: [6, 8] },
    { k: 6, label: "Caring for others", ex: "children, family members, helping others", c: "#d9894e", acts: [7] },
    { k: 7, label: "Free time", ex: "TV, streaming, social media, games, friends, sports, hobbies, religion, volunteering", c: "#b9cf7a", acts: [9, 10, 12] },
    { k: 8, label: "Travel", ex: "driving, commuting, riding, walking somewhere", c: "#4a5058", acts: [11] },
  ];
  const ME = [
    { k: "sex", label: "Sex", opts: ["Prefer not to say", "Male", "Female"] },
    { k: "race", label: "Race and Hispanic origin", opts: ["Prefer not to say", "Hispanic", "White, non-Hispanic", "Black, non-Hispanic", "Asian, non-Hispanic", "Other or multiple, non-Hispanic"] },
    { k: "school", label: "School", opts: ["Prefer not to say", "In high school", "In college or university", "Not enrolled"] },
    { k: "emp", label: "Paid job", opts: ["Prefer not to say", "Yes, I have a job", "No paid job"] },
    { k: "reg", label: "Region", opts: ["Prefer not to say", "Northeast", "Midwest", "South", "West"] },
    { k: "kid", label: "Children under 18 in your household", opts: ["Prefer not to say", "Yes", "No"] },
  ];
  const KEY = "sel-atus-myday";
  const blank = () => Array(48).fill(0);
  const fillRange = (arr, from, to, k) => { for (let i = from; i !== to; i = (i + 1) % 48) arr[i] = k; return arr; };
  const def = () => ({
    me: { age: "", sex: 0, race: 0, school: 0, emp: 0, reg: 0, kid: 0 },
    wk: fillRange(blank(), 38, 6, 1), sat: fillRange(blank(), 40, 10, 1),
    tv: { wk: "", sat: "" }, shop: { wk: false, sat: false }, which: "wk", brush: 3, cmp: "like", cday: "wk",
  });
  const load = () => { try { return Object.assign(def(), JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { return def(); } };
  const saved = () => { try { return !!localStorage.getItem(KEY); } catch (e) { return false; } };
  const save = (st) => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* ignore */ } };
  const half = (i) => S.clock(i * 30);
  const hrsOf = (st, w) => { const h = Array(9).fill(0); st[w].forEach((k) => { h[k] += 0.5; }); return h; };
  window.MYDAY = { CAT, ME, KEY, blank, fillRange, load, saved, save, half, hrsOf };
})();
