# Duo Ready

A static site that checks which iPhone apps are optimized for iPhone Duo and suggests optimized alternatives.

## Files
- `index.html` – the page and styles
- `app.js` – UI, App Store lookups (JSONP), screenshot reading (Tesseract.js, loaded from jsDelivr on first use)
- `logic.js` – matching and classification rules, no DOM (testable in Node)
- `duo-db.js` – the curated "Made for iPhone Duo" list. **Edit this to keep the site accurate.**

## Hosting
Any static host works (GitHub Pages, Netlify, Firebase Hosting). No build step and no server.
You can also open `index.html` locally.

## How an app is classified
1. Marked by the user on this device (local only) → that verdict
2. On the curated list → Made for iPhone Duo / Coming soon
3. Developer is Apple → Apple app (optimized at launch)
4. Current version released before `sdkCutoff` (Oct 15, 2026) → Not optimized
5. Otherwise → Check App Store (might be optimized)

Apple exposes no "Made for iPhone Duo" flag in the public App Store API or web pages
(verified Dec 1, 2026), so step 2 is the only positive signal.

## Maintaining the list
- Add apps to `duo-db.js`. Pin `id` (App Store trackId, the number in the app's URL) when you can, because name matching is a fallback.
- Users can mark apps Yes or No. "Copy my reports" exports those marks as JSON. To collect reports centrally,
  replace the localStorage `overrides` with a Firestore collection.

## Limits
- Apple's search API allows about 20 calls a minute. Results are cached for 3 days in localStorage.
- Screenshot reading is tuned for Settings › General › iPhone Storage and needs a review pass. The names land in an editable list.
