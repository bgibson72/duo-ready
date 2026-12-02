/* Duo Ready — page behaviour. Depends on duo-db.js (DUO_DB) and logic.js (DuoLogic). */
{
  const DB = window.DUO_DB, L = window.DuoLogic;
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let running = false, stopReq = false;
  // A wait that ends early when the user presses Stop.
  async function nap(ms) { const end = Date.now() + ms; while (Date.now() < end && !stopReq) await sleep(Math.min(200, end - Date.now())); }
  const LABEL = { optimized: "Made for iPhone Duo", apple: "Apple app", coming: "Coming soon", unknown: "Check App Store", not: "Not optimized", missing: "Not found" };
  const TESSERACT = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";

  /* ---------- storage (may be unavailable) ---------- */
  const store = {
    get(k, d) { try { const v = localStorage.getItem("duo:" + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("duo:" + k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
  };
  let overrides = store.get("overrides", {});
  let picked = [];
  let results = store.get("results", []);
  let filter = null;

  /* ---------- App Store search via JSONP (the API doesn't allow browser fetch) ---------- */
  function jsonp(url) {
    return new Promise((resolve, reject) => {
      const cb = "duo_cb_" + Math.random().toString(36).slice(2);
      const s = document.createElement("script");
      const done = () => { clearTimeout(t); delete window[cb]; s.remove(); };
      const t = setTimeout(() => { done(); reject(new Error("timeout")); }, 15000);
      window[cb] = data => { done(); resolve(data); };
      s.onerror = () => { done(); reject(new Error("network")); };
      s.src = url + "&callback=" + cb;
      document.head.appendChild(s);
    });
  }
  let liveCalls = 0;
  async function search(term, limit, onWait) {
    const country = $("country").value;
    const key = "s2:" + country + ":" + limit + ":" + L.normalize(term);
    const hit = store.get(key);
    if (hit && Date.now() - hit.t < 3 * 864e5) return hit.r;
    if (liveCalls >= 15) await nap(3100); // stay under ~20 lookups a minute
    if (stopReq) throw new Error("stopped");
    liveCalls++;
    const url = "https://itunes.apple.com/search?entity=software&media=software&country=" + country +
      "&limit=" + limit + "&term=" + encodeURIComponent(term);
    let data;
    try { data = await jsonp(url); }
    catch (e) {
      if (onWait) onWait();
      await nap(30000);
      if (stopReq) throw new Error("stopped");
      data = await jsonp(url);
    }
    const r = (data.results || []).map(slim);
    store.set(key, { t: Date.now(), r });
    return r;
  }
  const slim = a => ({ trackId: a.trackId, trackName: a.trackName, artistName: a.artistName, artworkUrl100: a.artworkUrl100,
    trackViewUrl: a.trackViewUrl, primaryGenreName: a.primaryGenreName, genres: a.genres, currentVersionReleaseDate: a.currentVersionReleaseDate,
    description: (a.description || "").slice(0, 1200) });

  /* ---------- live App Store details for listed apps (icons, links, categories) ---------- */
  async function enrich() {
    const country = $("country").value, key = "e2:" + country;
    let cache = store.get(key);
    if (!cache || Date.now() - cache.t > 7 * 864e5) {
      const ids = DB.apps.filter(x => x.id).map(x => x.id), a = {};
      try {
        for (let i = 0; i < ids.length; i += 50) {
          liveCalls++;
          const data = await jsonp("https://itunes.apple.com/lookup?entity=software&country=" + country + "&id=" + ids.slice(i, i + 50).join(","));
          (data.results || []).forEach(r => { a[r.trackId] = slim(r); });
        }
      } catch (e) { return; } // keep hand-set categories if Apple is unreachable
      cache = { t: Date.now(), a };
      store.set(key, cache);
    }
    DB.apps.forEach(x => { x.app = x.id ? cache.a[x.id] : undefined; });
    renderList(); render();
  }
  $("country").addEventListener("change", enrich);

  /* ---------- tabs ---------- */
  const tabs = ["shots", "paste", "search"];
  function showTab(name) {
    tabs.forEach(t => { $("t-" + t).setAttribute("aria-selected", t === name); $("p-" + t).hidden = t !== name; });
  }
  tabs.forEach(t => $("t-" + t).addEventListener("click", () => showTab(t)));

  /* ---------- screenshots → names (OCR on device) ---------- */
  let worker = null;
  function loadScript(src) {
    return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  }
  /* Make screenshots easier to read: dark mode becomes dark-on-light, coloured areas
     (app icons, the storage bar, blue links) are blanked, and contrast is stretched. */
  async function cleanImage(file) {
    const bmp = await createImageBitmap(file);
    const scale = bmp.width < 900 ? 2 : 1;
    const c = document.createElement("canvas");
    c.width = bmp.width * scale; c.height = bmp.height * scale;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(bmp, 0, 0, c.width, c.height);
    const img = ctx.getImageData(0, 0, c.width, c.height), d = img.data, n = d.length / 4;
    const g = new Float32Array(n);
    let sum = 0;
    for (let i = 0; i < n; i++) sum += 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
    const dark = sum / n < 128;
    const hist = new Uint32Array(256);
    for (let i = 0; i < n; i++) {
      const r = d[i * 4], gr = d[i * 4 + 1], b = d[i * 4 + 2];
      const mx = Math.max(r, gr, b), mn = Math.min(r, gr, b);
      const lum = (0.299 * r + 0.587 * gr + 0.114 * b) / 255;
      let v = dark ? 1 - lum : lum;
      if (mx > 0 && (mx - mn) / mx > 0.3) v = 1;
      g[i] = v; hist[Math.round(v * 255)]++;
    }
    const pct = p => { let acc = 0; for (let k = 0; k < 256; k++) { acc += hist[k]; if (acc >= n * p) return k / 255; } return 1; };
    const lo = pct(0.01), hi = Math.max(pct(0.99), lo + 0.01);
    for (let i = 0; i < n; i++) {
      const v = Math.round(Math.min(1, Math.max(0, (g[i] - lo) / (hi - lo))) * 255);
      d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  async function readShots(files) {
    files = [...files].filter(f => f.type.startsWith("image/"));
    if (!files.length) return;
    const status = $("ocrStatus"), bar = $("ocrBar");
    bar.hidden = false; let i = 0;
    const setBar = p => { bar.firstElementChild.style.width = Math.round(((i + p) / files.length) * 100) + "%"; };
    try {
      if (!window.Tesseract) { status.textContent = "Loading the text reader (about 4 MB, first time only)…"; await loadScript(TESSERACT); }
      if (!worker) {
        worker = await Tesseract.createWorker("eng", 1, { logger: m => { if (m.status === "recognizing text") setBar(m.progress); } });
        await worker.setParameters({ tessedit_pageseg_mode: "11" }); // sparse text: rows of short labels
      }
      const names = [];
      for (i = 0; i < files.length; i++) {
        status.textContent = "Reading screenshot " + (i + 1) + " of " + files.length + "…";
        const { data } = await worker.recognize(await cleanImage(files[i]));
        names.push(...L.parseOcrText(data.text));
      }
      setBar(0);
      const before = L.parsePasted($("paste").value).length;
      const merged = L.parsePasted($("paste").value + "\n" + names.join("\n"));
      $("paste").value = merged.join("\n");
      const added = merged.length - before;
      status.textContent = added
        ? "Found " + added + " app name" + (added === 1 ? "" : "s") + ". Check them in “Paste a list” (fix any odd spellings), then press Check apps."
        : "Couldn't find any new app names. Make sure the screenshots show Settings › General › iPhone Storage.";
      showTab("paste");
    } catch (e) {
      status.textContent = "Couldn't read the screenshots (" + e.message + "). You can type or paste the names instead.";
    }
  }
  $("files").addEventListener("change", e => readShots(e.target.files));
  const drop = $("drop");
  ["dragenter", "dragover"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add("over"); }));
  ["dragleave", "drop"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove("over"); }));
  drop.addEventListener("drop", e => readShots(e.dataTransfer.files));

  $("sample").addEventListener("click", () => {
    $("paste").value = ["Netflix", "Slack", "AnkiMobile Flashcards", "Spotify", "Instagram", "Things 3", "Duolingo", "Microsoft Outlook", "Uber", "Fantastical"].join("\n");
  });

  /* ---------- search & pick ---------- */
  let qTimer;
  $("q").addEventListener("input", () => {
    clearTimeout(qTimer);
    const term = $("q").value.trim();
    if (term.length < 2) { $("sugg").innerHTML = ""; return; }
    qTimer = setTimeout(async () => {
      try {
        const r = await search(term, 8);
        if ($("q").value.trim() !== term) return;
        $("sugg").innerHTML = r.map((a, i) => '<li tabindex="0" data-i="' + i + '"><img src="' + esc(a.artworkUrl100) + '" width="36" height="36" alt=""><span><b>' +
          esc(a.trackName) + '</b><br><span class="note">' + esc(a.artistName) + "</span></span></li>").join("");
        $("sugg")._r = r;
      } catch (e) { $("sugg").innerHTML = '<li class="note">Search is unavailable right now. Try again in a minute.</li>'; }
    }, 350);
  });
  function pick(li) {
    const a = $("sugg")._r && $("sugg")._r[li.dataset.i];
    if (!a) return;
    if (!picked.some(p => p.trackId === a.trackId)) picked.push(a);
    $("q").value = ""; $("sugg").innerHTML = ""; renderPicked(); $("q").focus();
  }
  $("sugg").addEventListener("click", e => { const li = e.target.closest("li[data-i]"); if (li) pick(li); });
  $("sugg").addEventListener("keydown", e => { const li = e.target.closest("li[data-i]"); if (li && e.key === "Enter") pick(li); });
  function renderPicked() {
    $("picked").innerHTML = picked.map((a, i) => '<span class="chip">' + esc(a.trackName) +
      '<button data-rm="' + i + '" aria-label="Remove ' + esc(a.trackName) + '">×</button></span>').join("");
  }
  $("picked").addEventListener("click", e => { const b = e.target.closest("[data-rm]"); if (b) { picked.splice(+b.dataset.rm, 1); renderPicked(); } });

  /* ---------- run the check ---------- */
  $("run").addEventListener("click", async () => {
    const btn = $("run");
    if (running) { stopReq = true; btn.textContent = "Stopping…"; btn.disabled = true; return; }
    const names = L.parsePasted($("paste").value);
    const total = names.length + picked.length;
    if (!total) { $("runStatus").textContent = "Add some apps first: screenshots, a pasted list, or search."; return; }
    running = true; stopReq = false;
    btn.textContent = "Stop"; btn.classList.add("stop");
    const bar = $("runBar"); bar.hidden = false;
    results = picked.map(a => ({ query: a.trackName, app: a, confident: true }));
    filter = null; render();
    let i = 0;
    for (; i < names.length && !stopReq; i++) {
      $("runStatus").textContent = "Looking up " + (i + 1) + " of " + names.length + ": " + names[i];
      bar.firstElementChild.style.width = Math.round(((i + 1) / names.length) * 100) + "%";
      let best = null;
      try { best = L.pickBest(names[i], await search(names[i], 5, () => { $("runStatus").textContent = "Apple's lookup limit reached. Pausing 30 seconds…"; })); }
      catch (e) { if (stopReq) break; /* otherwise counted as not found */ }
      if (best && results.some(r => r.app && r.app.trackId === best.app.trackId)) continue;
      results.push(best ? { query: names[i], app: best.app, confident: best.confident } : { query: names[i], app: null });
      render();
    }
    store.set("results", results);
    const stopped = stopReq;
    running = false; stopReq = false;
    btn.disabled = false; btn.textContent = "Check apps"; btn.classList.remove("stop"); bar.hidden = true;
    $("runStatus").textContent = stopped
      ? "Stopped after " + i + " of " + names.length + " names. Results so far are below; press Check apps to start over."
      : "Checked " + results.length + " apps against the list updated " + L.fmtDate(DB.updated) + ".";
    if (stopped) return;
    $("results").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  });

  /* ---------- rendering ---------- */
  function statusOf(r) { return r.app ? L.classify(r.app, DB, overrides) : { status: "missing", reason: "No App Store match. Check the spelling." }; }

  function render() {
    const rows = results.map(r => ({ r, c: statusOf(r) }));
    const n = s => rows.filter(x => s.includes(x.c.status)).length;
    const found = rows.length - n(["missing"]);
    const ready = n(["optimized", "apple"]);
    const pc = found ? Math.round((ready / found) * 100) : 0;
    $("pct").textContent = found ? pc + "%" : "—";
    $("verdict").style.setProperty("--p", pc);
    $("ring").style.setProperty("--c", pc >= 60 ? "var(--green)" : pc >= 30 ? "var(--amber)" : "var(--red)");
    $("pctLabel").textContent = found ? "of your apps (" + ready + " of " + found + ") are ready for the Duo's inner display."
      : "of your apps are ready for the Duo's inner display. Add your apps to find out.";
    const groups = [["Made for Duo", ["optimized", "apple"]], ["Not optimized", ["not"]], ["Check App Store", ["unknown"]], ["Coming soon", ["coming"]], ["Not found", ["missing"]]];
    $("tally").innerHTML = rows.length ? groups.filter(g => n(g[1])).map(g => '<button class="tile" data-f="' + g[1].join(",") + '" aria-pressed="' +
      (filter === g[1].join(",")) + '"><b>' + n(g[1]) + "</b>" + g[0] + "</button>").join("") : "";
    $("results").hidden = !rows.length;
    const shown = filter ? rows.filter(x => filter.split(",").includes(x.c.status)) : rows;
    const order = { not: 0, unknown: 1, coming: 2, missing: 3, optimized: 4, apple: 5 };
    shown.sort((a, b) => order[a.c.status] - order[b.c.status]);
    $("resTitle").textContent = filter ? "Showing: " + groups.find(g => g[1].join(",") === filter)[0] : "Your apps";
    $("cards").innerHTML = shown.length ? shown.map(card).join("") : '<div class="empty">Nothing in this group.</div>';
    $("copyRep").hidden = !Object.keys(overrides).length;
  }

  const keyOf = r => r.app ? "a" + r.app.trackId : "q" + L.normalize(r.query);
  const X_ICON = '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  function removeBtn(r) {
    const name = r.app ? r.app.trackName : r.query;
    return '<button class="rm" data-del="' + esc(keyOf(r)) + '" aria-label="Remove ' + esc(name) + ' from your apps" title="Remove from list">' + X_ICON + "</button>";
  }

  function card({ r, c }) {
    if (!r.app) return '<article class="card glass">' + removeBtn(r) + '<div class="top2"><h3>' + esc(r.query) + '</h3></div><div><span class="pill s-missing">Not found</span></div><p>' + esc(c.reason) + "</p></article>";
    const a = r.app;
    let h = '<article class="card glass">' + removeBtn(r) + '<div class="top2"><img src="' + esc(a.artworkUrl100) + '" width="56" height="56" alt="" loading="lazy"><div><h3><a href="' +
      esc(a.trackViewUrl) + '" target="_blank" rel="noopener">' + esc(a.trackName) + '</a></h3><div class="dev">' + esc(a.artistName) + " · " + esc(a.primaryGenreName) +
      '</div></div></div><div><span class="pill s-' + c.status + '">' + LABEL[c.status] + "</span></div><p>" + esc(c.reason) + "</p>";
    if (!r.confident) h += '<p class="note">Closest App Store match for “' + esc(r.query) + "”.</p>";
    if (["not", "unknown", "coming"].includes(c.status)) {
      const alts = L.alternatives(a, DB, 3);
      h += alts.length ? '<div class="alts"><span>Try instead:</span>' + alts.map(altHtml).join("") + "</div>"
        : '<p class="note">No close match among the optimized ' + esc(a.primaryGenreName) + " apps on the list yet.</p>";
    }
    if (c.source === "you") h += '<div class="mark"><button data-undo="' + a.trackId + '">Undo my mark</button></div>';
    else if (["not", "unknown"].includes(c.status)) h += '<div class="mark"><span class="note">On your Duo, is it optimized?</span><button data-mark="optimized" data-id="' + a.trackId +
      '">Yes</button><button data-mark="not" data-id="' + a.trackId + '">No</button></div>';
    return h + "</article>";
  }

  function altHtml(s) {
    return s.app
      ? '<a class="alt" href="' + esc(s.app.trackViewUrl) + '" target="_blank" rel="noopener"><img src="' + esc(s.app.artworkUrl100) + '" width="20" height="20" alt="">' + esc(s.name) + "</a>"
      : '<button class="alt" data-alt="' + esc(s.name) + '">' + esc(s.name) + "</button>";
  }

  $("tally").addEventListener("click", e => { const t = e.target.closest("[data-f]"); if (!t) return; filter = filter === t.dataset.f ? null : t.dataset.f; render(); });
  /* ---------- removing an app from the list ---------- */
  let pendingDel = null;
  const dlg = $("confirmDel");
  function askRemove(key) {
    const r = results.find(x => keyOf(x) === key);
    if (!r) return;
    const name = r.app ? r.app.trackName : r.query;
    if (!dlg || typeof dlg.showModal !== "function") { // very old browsers
      if (window.confirm("Remove " + name + " from your apps?")) removeApp(key);
      return;
    }
    pendingDel = key;
    $("delName").textContent = name;
    dlg.returnValue = "";
    dlg.showModal();
    $("delCancel").focus();
  }
  if (dlg) dlg.addEventListener("close", () => { if (dlg.returnValue === "remove" && pendingDel) removeApp(pendingDel); pendingDel = null; });
  if (dlg) dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close("cancel"); }); // click on the backdrop

  function removeApp(key) {
    const r = results.find(x => keyOf(x) === key);
    if (!r) return;
    results = results.filter(x => x !== r);
    // also drop it from the inputs, so the next "Check apps" doesn't bring it back
    const q = L.normalize(r.query);
    $("paste").value = $("paste").value.split("\n").filter(l => L.normalize(l.replace(/^\s*(?:[-*•·]|\d+[.)])\s*/, "")) !== q).join("\n");
    if (r.app) { picked = picked.filter(p => p.trackId !== r.app.trackId); renderPicked(); }
    store.set("results", results);
    const name = r.app ? r.app.trackName : r.query;
    $("runStatus").textContent = "Removed " + name + " from your apps.";
    if (filter && !results.some(x => filter.split(",").includes(statusOf(x).status))) filter = null;
    render();
  }

  $("cards").addEventListener("click", async e => {
    const del = e.target.closest("[data-del]");
    if (del) { askRemove(del.dataset.del); return; }
    const m = e.target.closest("[data-mark]"), u = e.target.closest("[data-undo]"), alt = e.target.closest("[data-alt]");
    if (m) { const r = results.find(x => x.app && x.app.trackId === +m.dataset.id);
      overrides[m.dataset.id] = { status: m.dataset.mark, name: r ? r.app.trackName : "", at: new Date().toISOString().slice(0, 10) }; store.set("overrides", overrides); render(); }
    if (u) { delete overrides[u.dataset.undo]; store.set("overrides", overrides); render(); }
    if (alt) { alt.textContent = "Opening…"; try { const b = L.pickBest(alt.dataset.alt, await search(alt.dataset.alt, 5)); if (b) location.href = b.app.trackViewUrl; else alt.textContent = "Not in this store"; }
      catch (err) { alt.textContent = "Try again"; } }
  });

  async function copy(text, btn) {
    const was = btn.textContent;
    try { await navigator.clipboard.writeText(text); btn.textContent = "Copied"; } catch (e) { btn.textContent = "Copy failed"; }
    setTimeout(() => { btn.textContent = was; }, 1600);
  }
  $("copyRes").addEventListener("click", e => copy(results.map(r => (r.app ? r.app.trackName : r.query) + " — " + LABEL[statusOf(r).status]).join("\n"), e.currentTarget));
  $("copyRep").addEventListener("click", e => copy(JSON.stringify(Object.entries(overrides).map(([id, o]) => ({ trackId: +id, name: o.name, status: o.status, date: o.at })), null, 2), e.currentTarget));

  /* ---------- the curated list ---------- */
  function renderList() {
    const byGenre = {};
    DB.apps.forEach(s => { const g = s.app ? s.app.primaryGenreName : s.genre; (byGenre[g] = byGenre[g] || []).push(s); });
    $("list").innerHTML = Object.keys(byGenre).sort().map(g => "<section class=\"glass\"><h3>" + esc(g) + "</h3><ul>" +
      byGenre[g].sort((a, b) => a.name.localeCompare(b.name)).map(s => "<li><span class=\"nm\">" +
        (s.app ? '<img src="' + esc(s.app.artworkUrl100) + '" width="22" height="22" alt="" loading="lazy"><a href="' + esc(s.app.trackViewUrl) + '" target="_blank" rel="noopener">' + esc(s.name) + "</a>" : esc(s.name)) +
        "</span><small>" + (s.status === "coming" ? "Coming soon" : s.source === "story" ? "Editors’ pick" : esc(s.region || "")) + "</small></li>").join("") + "</ul></section>").join("");
    const src = Object.values(DB.sources).map(x => '<a href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(x.label) + "</a>").join(" and ");
    $("listMeta").innerHTML = DB.apps.filter(s => s.status === "optimized").length + " optimized apps and " +
      DB.apps.filter(s => s.status === "coming").length + " announced, from " + src + ". Updated " + esc(L.fmtDate(DB.updated)) + ".";
  }

  renderList();
  enrich();
  $("badge").textContent = "List updated " + L.fmtDate(DB.updated);
  render();
  if (results.length) $("runStatus").textContent = "Showing your last check. Press Check apps to run it again.";
}
