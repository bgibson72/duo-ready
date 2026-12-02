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

  // A seed's categories: live App Store data when the page has fetched it, else the hand-set genre.
  const sGenres = s => (s.app && s.app.genres && s.app.genres.length ? [s.app.primaryGenreName] : [s.genre]);

  function alternatives(app, db, n) {
    const genres = (app.genres && app.genres.length ? app.genres : [app.primaryGenreName]).filter(Boolean);
    const own = matchSeed(app, db);
    return db.apps
      .filter(s => s !== own && s.id !== app.trackId && !seedNames(s).includes(normalize(baseName(app.trackName))) && s.status === "optimized" && sGenres(s).some(g => genres.includes(g)))
      .map(s => ({ s, score: Math.min(...sGenres(s).map(g => genres.indexOf(g)).filter(i => i >= 0)) * 10 + (s.region ? 5 : 0) + (s.app ? 0 : 2) }))
      .sort((a, b) => a.score - b.score)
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

  /* Turn OCR text from Settings > General > iPhone Storage screenshots into app names. */
  function parseOcrText(text) {
    const out = [], seen = new Set();
    for (const raw of String(text || "").split(/\r?\n/)) {
      const line = cleanLine(raw.trim());
      if (line.length < 2) continue;
      if (/(last|never)\s+used/i.test(line) || /iphone storage/i.test(line) || /^[<‹]/.test(line)) continue;
      if (/\bGB\b.*\bused\b/i.test(line) || /^\d{1,2}:\d{2}/.test(line)) continue;
      if (/^\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}$/.test(line)) continue;
      if (HEADERS.has(normalize(line))) continue;
      const letters = (line.match(/\p{L}/gu) || []).length;
      if (letters < 2 || letters / line.length < 0.5) continue;
      const key = normalize(line);
      if (!key || seen.has(key)) continue;
      seen.add(key); out.push(line);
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
