/* Dashboard administration: turn pages, panels, curriculum modules and use cases on and off, then publish.
   Loaded by core.js on every page when an admin is signed in, and directly by admin.html (sign-in page).
   Sign-in = a GitHub fine-grained token with Contents read/write on this repository only, kept in sessionStorage
   (this tab only). Publish writes assets/features.json to gh-pages (live site) and site/assets/features.json to
   main (source), so the next render keeps the same settings. */
(() => {
  "use strict";
  const S = window.SEL;
  if (!S || !S.FEAT || !S.PAGES) {
    /* the browser still holds an older core.js (GitHub Pages lets browsers cache files for 10 minutes) */
    const b = document.getElementById("admin-body");
    if (b) b.innerHTML = '<div class="panel"><p><b>This page was just updated.</b> Reload it with Ctrl+F5 (Cmd+Shift+R on a Mac) to load the new version.</p></div>';
    return;
  }
  const REPO = "sdorius/Social-Ecology-Lab-ATUS";
  const API = "https://api.github.com";
  const FILES = [["gh-pages", "assets/features.json"], ["main", "site/assets/features.json"]];
  const F = S.FEAT;
  const token = () => { try { return sessionStorage.getItem(S.ADMIN_KEY) || ""; } catch (e) { return ""; } };
  const hdr = (t = token()) => ({ Authorization: `Bearer ${t}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" });
  const PNAME = Object.fromEntries(S.PAGES.map(([f, n]) => [f, n]));
  const pageName = (f) => PNAME[f] || f;
  const label = (k) => F.labels[k] || (k.startsWith("page:") ? `Page: ${pageName(k.slice(5))}` : k);
  const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
  const dirty = () => !sameSet([...F.off], F.published.off);

  function saveDraft() {
    try { localStorage.setItem(S.DRAFT_KEY, JSON.stringify({ off: [...F.off], labels: F.labels })); } catch (e) { /* ignore */ }
  }
  function setOff(k, off, lab) {
    if (lab) F.labels[k] = lab;
    if (off) F.off.add(k); else F.off.delete(k);
    saveDraft();
    S.applyFeatures();
    refresh();
  }
  function resetAll() {
    if (!F.off.size) { say("Everything is already on."); return; }
    if (!window.confirm(`Turn everything back on? This clears all ${F.off.size} switches (the dashboard defaults). Visitors keep the current settings until you click Publish.`)) return;
    F.off = new Set();
    saveDraft();
    S.applyFeatures();
    refresh();
    say("Everything is on (dashboard defaults). Click Publish to make it live.");
  }
  function discard() {
    if (!dirty()) return;
    if (!window.confirm("Discard your unpublished changes and go back to the published settings?")) return;
    try { localStorage.removeItem(S.DRAFT_KEY); } catch (e) { /* ignore */ }
    F.off = new Set(F.published.off);
    S.applyFeatures();
    refresh();
    say("Back to the published settings.");
  }
  function signOut() {
    try { sessionStorage.removeItem(S.ADMIN_KEY); } catch (e) { /* ignore */ }
    window.location.reload();
  }

  /* ---------- publish to GitHub ---------- */
  const b64 = (s) => btoa(unescape(encodeURIComponent(s)));
  async function put(branch, path, text, msg) {
    const url = `${API}/repos/${REPO}/contents/${path}`;
    const g = await fetch(`${url}?ref=${branch}&t=${Date.now()}`, { headers: hdr(), cache: "no-store" });
    let sha;
    if (g.ok) sha = (await g.json()).sha;
    else if (g.status !== 404) throw new Error(`GitHub refused to read ${path} on ${branch} (status ${g.status}).`);
    const who = { name: "sdorius", email: "sdorius@users.noreply.github.com" };
    const r = await fetch(url, { method: "PUT", headers: hdr(), body: JSON.stringify({ message: msg, content: b64(text), branch, committer: who, author: who, ...(sha ? { sha } : {}) }) });
    if (!r.ok) {
      const j = await r.json().catch(() => ({}));
      throw new Error(r.status === 401 ? "GitHub did not accept the token (it may have expired). Sign out and sign in again."
        : r.status === 403 || r.status === 404 ? "The token cannot write to this repository. It needs Contents: Read and write on Social-Ecology-Lab-ATUS."
        : `GitHub refused to save ${path} on ${branch} (status ${r.status}${j.message ? `: ${j.message}` : ""}).`);
    }
  }
  let busy = false;
  async function publish() {
    if (busy) return;
    const n = F.off.size;
    if (!window.confirm(n ? `Publish? ${n} item${n === 1 ? "" : "s"} will be hidden from every visitor:\n\n${[...F.off].map((k) => `• ${label(k)}`).join("\n")}` : "Publish? Everything will be on for every visitor (dashboard defaults).")) return;
    busy = true;
    refresh();
    say("Publishing…");
    const off = [...F.off].sort(), labels = {};
    off.forEach((k) => { labels[k] = label(k); });
    const text = `${JSON.stringify({ off, labels, updated: new Date().toISOString() }, null, 2)}\n`;
    const msg = n ? `Dashboard settings: ${n} item${n === 1 ? "" : "s"} turned off` : "Dashboard settings: everything on (defaults)";
    try {
      for (const [branch, path] of FILES) await put(branch, path, text, msg);
      F.published = { off, labels };
      try { localStorage.removeItem(S.DRAFT_KEY); } catch (e) { /* ignore */ }
      say("Published. GitHub Pages updates the live site in about a minute; reload to check.");
    } catch (e) {
      say(`Not published: ${e.message}`, true);
    }
    busy = false;
    refresh();
  }

  /* ---------- switches on panels, modules and use cases ---------- */
  function addSwitches() {
    document.querySelectorAll("main [data-feat]").forEach((el) => {
      const host = el.matches("details") ? el.querySelector(":scope > summary") : el;
      if (!host || host.querySelector(":scope > .featsw")) return;
      const b = document.createElement("button");
      b.type = "button";
      b.className = "featsw";
      b.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const k = el.dataset.feat, lab = `${pageName(S.HERE)} › ${el.dataset.featLabel || k}`;
        setOff(k, !S.isOff(k), k.startsWith("case:") ? (el.dataset.featLabel || k) : lab);
      });
      host.insertBefore(b, host.firstChild);
    });
    document.querySelectorAll("main .featsw").forEach((b) => {
      const el = b.closest("[data-feat]");
      if (!el) return;
      const on = !S.isOff(el.dataset.feat), txt = on ? "On" : "Off";
      if (b.textContent === txt && b.getAttribute("aria-pressed") === String(on)) return; /* unchanged: no DOM write, so the observer stays quiet */
      b.setAttribute("aria-pressed", String(on));
      b.textContent = txt;
      b.setAttribute("aria-label", `${el.dataset.featLabel || "This item"}: ${on ? "shown to visitors. Click to hide it" : "hidden from visitors. Click to show it"}`);
    });
  }

  /* ---------- bottom bar (every page but admin.html) ---------- */
  let bar = null, msgEl = null, msgTimer = null;
  function say(t, err) {
    const el = msgEl || document.getElementById("admmsg");
    if (!el) return;
    el.textContent = t;
    el.style.color = err ? "#ffb4a3" : "";
    clearTimeout(msgTimer);
    if (!err && !/…$/.test(t)) msgTimer = setTimeout(() => { el.textContent = ""; }, 9000);
  }
  function makeBar() {
    bar = document.createElement("div");
    bar.className = "sel-adminbar";
    bar.setAttribute("role", "region");
    bar.setAttribute("aria-label", "Dashboard administration");
    bar.innerHTML = `<span class="st"><b>Admin</b> · <span id="admst"></span> <span id="admmsg2" aria-live="polite"></span></span>
      <button type="button" id="admpage"></button>
      <button type="button" id="admreset">Turn everything on</button>
      <button type="button" id="admdisc">Discard changes</button>
      <button type="button" class="pub" id="admpub">Publish</button>
      <a href="admin.html">Admin page</a>
      <button type="button" id="admout">Sign out</button>`;
    document.body.appendChild(bar);
    msgEl = bar.querySelector("#admmsg2");
    bar.querySelector("#admpage").addEventListener("click", () => setOff(`page:${S.HERE}`, !S.isOff(`page:${S.HERE}`), `Page: ${pageName(S.HERE)}`));
    bar.querySelector("#admreset").addEventListener("click", resetAll);
    bar.querySelector("#admdisc").addEventListener("click", discard);
    bar.querySelector("#admpub").addEventListener("click", publish);
    bar.querySelector("#admout").addEventListener("click", signOut);
  }
  const statusText = () => `${F.off.size ? `${F.off.size} item${F.off.size === 1 ? "" : "s"} off` : "everything on"}${dirty() ? " · <b>unpublished changes</b>" : " · matches the live site"}`;
  function refresh() {
    if (bar) {
      bar.querySelector("#admst").innerHTML = statusText();
      const po = S.isOff(`page:${S.HERE}`);
      const pb = bar.querySelector("#admpage");
      pb.textContent = po ? "This page: Off" : "This page: On";
      pb.setAttribute("aria-pressed", String(!po));
      bar.querySelector("#admdisc").disabled = !dirty() || busy;
      bar.querySelector("#admpub").disabled = busy;
      bar.querySelector("#admreset").disabled = busy;
      addSwitches();
    }
    if (document.getElementById("admin")) adminPage();
  }

  /* ---------- admin.html ---------- */
  function adminPage() {
    const root = document.getElementById("admin-body");
    if (!root) return;
    if (!token()) {
      root.innerHTML = `
        <div class="panel">
          <h2 style="margin-top:0">Sign in</h2>
          <p>Paste a GitHub access token that can change this dashboard's repository. It stays in this browser tab only, and is cleared when you close the tab or sign out.</p>
          <form id="signin" class="ctl" style="align-items:flex-end">
            <label style="flex:1 1 320px">GitHub token<input id="tok" type="password" autocomplete="off" spellcheck="false" style="width:100%;font-size:15px;padding:6px 8px"></label>
            <button class="btn" type="submit">Sign in</button>
          </form>
          <p id="admmsg" class="cap" aria-live="polite"></p>
        </div>
        <div class="panel prose">
          <h2 style="margin-top:0">Getting a token (once)</h2>
          <ol>
            <li>Signed in to GitHub, open <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">Settings → Developer settings → Fine-grained tokens → Generate new token</a>.</li>
            <li>Name it (for example "ATUS Explorer admin") and pick an expiration (90 days is a good balance).</li>
            <li>Under <b>Repository access</b>, choose <b>Only select repositories</b> and pick <b>Social-Ecology-Lab-ATUS</b>.</li>
            <li>Under <b>Permissions → Repository permissions</b>, set <b>Contents</b> to <b>Read and write</b>. Leave everything else at No access.</li>
            <li>Click <b>Generate token</b>, copy it, and keep it in your password manager. GitHub shows it only once.</li>
          </ol>
          <p class="cap">Anyone who has the token can change the repository's files, so don't share it. If it leaks, delete it on the same GitHub page.</p>
        </div>`;
      root.querySelector("#signin").addEventListener("submit", signIn);
      return;
    }
    const pages = S.PAGES.filter(([f]) => f !== "index.html");
    const items = [...F.off].filter((k) => !k.startsWith("page:")).sort();
    root.innerHTML = `
      <div class="panel">
        <h2 style="margin-top:0">Settings</h2>
        <p>Status: ${statusText()}</p>
        <div class="ctl">
          <button class="btn" type="button" id="apub"${busy ? " disabled" : ""}>Publish</button>
          <button class="btn" type="button" id="areset">Turn everything on (defaults)</button>
          <button class="btn" type="button" id="adisc"${dirty() ? "" : " disabled"}>Discard changes</button>
          <button class="btn" type="button" id="aout">Sign out</button>
        </div>
        <p id="admmsg" class="cap" aria-live="polite"></p>
        <p class="hint"><span><span class="lead">How it works:</span>Browse the dashboard as usual. Every panel, chart, curriculum module and use case has an <b>On/Off</b> switch at its top right; switched-off items are dimmed with a dashed outline so you can turn them back on. The bar at the bottom of every page has a switch for the whole page, and Publish. Nothing changes for visitors until you click <b>Publish</b>.</span></p>
      </div>
      <div class="grid2">
        <div class="panel">
          <h2 style="margin-top:0">Pages</h2>
          <p class="cap" style="margin-top:0">A page that is off disappears from the menu, the Overview cards and the next/previous links. Anyone who follows an old link sees a short "not available" notice. The Overview is always on.</p>
          <ul class="admlist">${pages.map(([f, n]) => { const on = !S.isOff(`page:${f}`); return `<li><a href="${f}">${S.esc(n)}</a><button type="button" class="featsw" data-pg="${f}" aria-pressed="${on}" aria-label="${S.esc(n)}: ${on ? "on. Click to turn the page off" : "off. Click to turn the page on"}">${on ? "On" : "Off"}</button></li>`; }).join("")}</ul>
        </div>
        <div class="panel">
          <h2 style="margin-top:0">Turned off inside pages</h2>
          ${items.length ? `<ul class="admlist">${items.map((k) => `<li><span>${S.esc(label(k))}</span><button type="button" class="featsw" data-k="${S.esc(k)}" aria-pressed="false" aria-label="${S.esc(label(k))}: off. Click to turn it on">Off</button></li>`).join("")}</ul>` : '<p class="cap" style="margin-top:0">Nothing. Every panel, module and use case is on.</p>'}
        </div>
      </div>`;
    root.querySelector("#apub").addEventListener("click", publish);
    root.querySelector("#areset").addEventListener("click", resetAll);
    root.querySelector("#adisc").addEventListener("click", discard);
    root.querySelector("#aout").addEventListener("click", signOut);
    root.querySelectorAll("[data-pg]").forEach((b) => b.addEventListener("click", () => setOff(`page:${b.dataset.pg}`, !S.isOff(`page:${b.dataset.pg}`), `Page: ${pageName(b.dataset.pg)}`)));
    root.querySelectorAll("[data-k]").forEach((b) => b.addEventListener("click", () => setOff(b.dataset.k, false)));
  }
  async function signIn(e) {
    e.preventDefault();
    const t = document.getElementById("tok").value.trim();
    if (!t) { say("Paste your token first.", true); return; }
    say("Checking the token with GitHub…");
    try {
      const r = await fetch(`${API}/repos/${REPO}`, { headers: hdr(t), cache: "no-store" });
      if (r.status === 401) throw new Error("GitHub did not accept this token. Check that you copied all of it and that it has not expired.");
      if (!r.ok) throw new Error(`This token cannot see the Social-Ecology-Lab-ATUS repository (status ${r.status}). Check its repository access.`);
      const j = await r.json();
      if (j.permissions && !j.permissions.push) throw new Error("This GitHub account cannot write to the repository.");
    } catch (err) {
      say(err.message || "Could not reach GitHub. Check your connection and try again.", true);
      return;
    }
    try { sessionStorage.setItem(S.ADMIN_KEY, t); } catch (err) { say("This browser blocked storage for the sign-in. Allow site data and try again.", true); return; }
    /* reload so core.js picks up the draft and admin mode */
    window.location.reload();
  }

  /* ---------- start ---------- */
  S.featReady.then(() => {
    if (document.getElementById("admin")) { adminPage(); return; }
    if (!token()) return;
    makeBar();
    refresh();
    let q = null;
    new MutationObserver(() => { if (!q) q = setTimeout(() => { q = null; addSwitches(); }, 60); }).observe(document.querySelector("main") || document.body, { childList: true, subtree: true });
    document.addEventListener("sel-features", () => { if (bar) bar.querySelector("#admst").innerHTML = statusText(); });
  });
})();
