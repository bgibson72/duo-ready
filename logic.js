/* Duo Ready — pure logic (no DOM), shared by the page and the Node tests. */
(function (root) {
  const SIZE = /\s*\d+(?:[.,]\d+)?\s?(?:KB|MB|GB|TB|bytes)\s*$/i;
  const HEADERS = new Set(["iphone storage", "general", "settings", "recommendations", "show all",
    "enable", "offload unused apps", "system data", "ios", "storage", "apps", "back", "edit", "search"]);

  function normalize(s) {
    return String(s || "")
      .normalize("NFKD").replace(/[̀-ͯ]/g, "")
      .replace(/[’‘`]/g, "'").replace(/&/g, " and ")
      .toLowerCase().replace(/[^a-z0-9+' ]+/g, " ").replace(/'/g, "")
      .replace(/\s+/g, " ").trim();
  }

  // "Fantastical - Calendar & Tasks" -> "Fantastical"; "Bear: Markdown Notes" -> "Bear"
  function baseName(trackName) {
    return String(trackName || "").split(/\s+[-–—|:]\s+|:\s+/)[0].trim();
  }

  function seedNames(seed) {
    return [seed.name].concat(seed.aliases || []).map(normalize);
  }

  function matchSeed(app, db) {
    const base = normalize(baseName(app.trackName));
    const full = normalize(app.trackName);
    const artist = normalize(app.artistName);
    for (const seed of db.apps) {
      if (seed.id) { if (seed.id === app.trackId) return seed; continue; } // pinned: exact ID only
      const names = seedNames(seed);
      const hints = (seed.artist || []).map(normalize);
      const artistOk = hints.length === 0 || hints.some(h => artist.includes(h));
      if (!artistOk) continue;
      if (names.includes(base) || names.includes(full)) return seed;
      // e.g. "Zoom Workplace" vs seed "Zoom": only when the developer is confirmed
      if (hints.length && names.some(n => base.startsWith(n + " "))) return seed;
    }
    return null;
  }

  function fmtDate(iso) {
    const d = new Date(iso);
    return isNaN(d) ? "an unknown date"
      : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  }

  /* Returns { status, reason, source, seed }
     status: optimized | coming | apple | not | unknown */
  function classify(app, db, overrides) {
    const o = overrides && overrides[app.trackId];
    if (o) {
      return { status: o.status, source: "you",
        reason: o.status === "optimized" ? "You marked this as Made for iPhone Duo."
          : "You marked this as not optimized for iPhone Duo." };
    }
    const seed = matchSeed(app, db);
    if (seed) {
      return seed.status === "coming"
        ? { status: "coming", seed, source: "list",
            reason: "Announced by Apple as coming to iPhone Duo, but not shipped when this list was updated." }
        : { status: "optimized", seed, source: "list",
            reason: "On the curated Made for iPhone Duo list" + (seed.region ? " (highlighted in " + seed.region + ")." : ".") };
    }
    if (/^apple( inc)?$/.test(normalize(app.artistName))) {
      return { status: "apple", source: "rule",
        reason: "Made by Apple. Apple's own apps were optimized for iPhone Duo at launch." };
    }
    const updated = new Date(app.currentVersionReleaseDate);
    const cutoff = new Date(db.sdkCutoff + "T00:00:00Z");
    if (!isNaN(updated) && updated < cutoff) {
      return { status: "not", source: "rule",
        reason: "Last updated " + fmtDate(app.currentVersionReleaseDate) +
          ", before apps could be built for iPhone Duo (" + fmtDate(db.sdkCutoff) + "). It will run letterboxed." };
    }
    return { status: "unknown", source: "rule",
      reason: "Updated " + fmtDate(app.currentVersionReleaseDate) +
        ", after iPhone Duo builds opened, so it might be optimized. Look for the Made for iPhone Duo badge in the App Store." };
  }

  /* ---------- alternatives ----------
     Only apps in the same primary App Store category qualify (secondary categories are too broad:
     many apps list "Productivity" second). Within the category, apps are ranked by the keywords their
     App Store descriptions share, weighted so rare words count more than common ones. When both
     descriptions are known, a candidate needs at least two meaningful shared words to be suggested. */
  const STOP = new Set(("about after again also always among another anyone anything apple apps around available back based " +
    "because been before being best better between both bring build built can cannot change click come comes content could " +
    "create daily data device devices different does done download each easily easy enjoy even every everyone everything " +
    "experience features find first follow free from full give great have help here home into iphone ipad just keep know " +
    "latest like live love made make makes many more most much need never only other over people personal plan plans " +
    "please premium privacy policy purchase quick quickly real right same save simple simply since some start stay subscription " +
    "support take than that their them then there these they thing things this those through time today together tools " +
    "track used user users using want watch watchos well what when where whether which while widget widgets will with " +
    "within without world would year years your yours terms account accounts access already period renew renews trial " +
    "monthly annual automatically charged cancel settings store").split(" "));
  const primaryOf = a => a.primaryGenreName || (a.genres || [])[0] || "";
  const seedInfo = s => s.app || { trackName: s.name, primaryGenreName: s.genre, genres: [s.genre] };
  function keywords(a) {
    const text = ((a.trackName || "") + " " + (a.genres || []).slice(1).join(" ") + " " + (a.description || "")).toLowerCase();
    const out = new Set();
    for (let w of text.match(/[a-z][a-z'-]{3,}/g) || []) {
      w = w.replace(/'s$/, "").replace(/ies$/, "y").replace(/(?<=[^s])s$/, "");
      if (w.length > 3 && !STOP.has(w)) out.add(w);
    }
    return out;
  }

  function alternatives(app, db, n) {
    const primary = primaryOf(app);
    if (!primary) return [];
    const own = matchSeed(app, db);
    const pool = db.apps.filter(s => s !== own && s.status === "optimized" && s.id !== app.trackId &&
      !seedNames(s).includes(normalize(baseName(app.trackName))) && primaryOf(seedInfo(s)) === primary);
    if (!pool.length) return [];
    // How rare each word is across the whole list (rarer = more telling).
    const docs = db.apps.map(s => keywords(seedInfo(s)));
    const df = {}; docs.forEach(d => d.forEach(w => { df[w] = (df[w] || 0) + 1; }));
    const idf = w => Math.log((docs.length + 1) / ((df[w] || 0) + 1)) + 1;
    const mine = keywords(app), hasText = !!app.description;
    return pool
      .map(s => {
        const info = seedInfo(s), theirs = keywords(info);
        const shared = [...mine].filter(w => theirs.has(w));
        const score = shared.reduce((t, w) => t + idf(w), 0) - (s.region ? 0.5 : 0);
        return { s, score, shared: shared.length, judged: hasText && !!info.description };
      })
      .filter(x => !x.judged || x.shared >= 2)
      .sort((a, b) => (b.judged - a.judged) || (b.score - a.score))
      // keep only close runners-up: a weak third pick is worse than none
      .filter((x, i, arr) => arr[0].judged ? x.judged && x.score >= arr[0].score * 0.55 : true)
      .slice(0, n || 3)
      .map(x => x.s);
  }

  /* Pick the App Store result that best matches a typed / OCR'd name. */
  function pickBest(query, results) {
    const q = normalize(query);
    const qt = new Set(q.split(" "));
    let best = null, bestScore = -1;
    (results || []).forEach((r, i) => {
      const b = normalize(baseName(r.trackName)), f = normalize(r.trackName);
      let s;
      if (b === q) s = 100; else if (f === q) s = 95;
      else if (b.startsWith(q) || q.startsWith(b)) s = 70;
      else {
        const bt = b.split(" "); const hit = bt.filter(t => qt.has(t)).length;
        s = Math.round(60 * hit / new Set(bt.concat([...qt])).size);
      }
      s -= i; // App Store relevance as tie-breaker
      if (s > bestScore) { bestScore = s; best = r; }
    });
    return best ? { app: best, confident: bestScore >= 50 } : null;
  }

  function cleanLine(line) {
    return line.replace(/[>›»❯]+\s*$/, "").replace(SIZE, "").replace(/[>›»❯]+\s*$/, "").trim();
  }

  // "Last Used: 11/28/26" / "Never Used" (tolerates small OCR slips like "Lasf Usecl"); not "Offload Unused Apps"
  const USED = /\b(?:l[a-z]{2,3}|n[a-z]{3,4})\s*u[s5][a-z]{1,2}\b/i;
  const isUsed = l => USED.test(l) && !/unused/i.test(l);

  function isNameLike(line) {
    if (line.length < 2 || isUsed(line)) return false;
    if (/iphone storage/i.test(line) || /^[<‹]/.test(line)) return false;
    if (/\bGB\b.*\bused\b/i.test(line) || /^\d{1,2}:\d{2}/.test(line)) return false;
    if (/^\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}$/.test(line)) return false;
    if (HEADERS.has(normalize(line))) return false;
    const letters = (line.match(/\p{L}/gu) || []).length;
    return letters >= 2 && letters / line.length >= 0.5;
  }

  // Strip OCR debris at the edges: stray icon glyphs ("N Netflix" is rare, but "@ Spotify", "| Bear" are common)
  function tidy(line) {
    return cleanLine(line).replace(/^[^\p{L}\p{N}(]+/u, "").replace(/[^\p{L}\p{N})!+'’.]+$/u, "").replace(/\s{2,}/g, " ").trim();
  }

  /* Turn OCR text from Settings > General > iPhone Storage screenshots into app names.
     Each app row reads: name, size, then "Last Used: date" (size may come before or after).
     When those anchors are found, only the line nearest above each one is kept, which drops
     the storage summary, Recommendations text and icon debris. Otherwise, fall back to filtering. */
  function parseOcrText(text) {
    const lines = String(text || "").split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const out = [], seen = new Set();
    const add = name => { const k = normalize(name); if (k && !seen.has(k)) { seen.add(k); out.push(name); } };
    const anchors = lines.map((l, i) => isUsed(l) ? i : -1).filter(i => i >= 0);
    if (anchors.length >= 2) {
      const taken = new Set();
      for (const i of anchors) {
        for (let j = i - 1; j >= Math.max(0, i - 3); j--) {
          if (taken.has(j) || isUsed(lines[j])) break;
          const name = tidy(lines[j]);
          if (isNameLike(name)) { taken.add(j); add(name); break; }
        }
      }
      return out;
    }
    for (const raw of lines) {
      const name = tidy(raw);
      if (isNameLike(name) && !/unused|automatically|storage|documents/i.test(name)) add(name);
    }
    return out;
  }

  function parsePasted(text) {
    const out = [], seen = new Set();
    for (const raw of String(text || "").split(/\r?\n/)) {
      const line = raw.replace(/^\s*(?:[-*•·]|\d+[.)])\s*/, "").trim();
      const key = normalize(line);
      if (!key || seen.has(key)) continue;
      seen.add(key); out.push(line);
    }
    return out;
  }

  const api = { normalize, baseName, matchSeed, classify, alternatives, pickBest, parseOcrText, parsePasted, fmtDate };
  if (typeof module !== "undefined") module.exports = api; else root.DuoLogic = api;
})(typeof window !== "undefined" ? window : globalThis);
