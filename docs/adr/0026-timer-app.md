# 0026. The timer as an app that works offline

- Status: Accepted
- Date: 2026-12-30

## Context

The user asked for the timer to be a PWA: installed on the home screen, and usable where there is no network. The rest of the site is a notebook that is read in the browser. Solves already live on the device ([0014](0014-timer-data-model.md)) and scrambles are made there ([0025](0025-rust-scrambler.md)), so only the files of the timer were missing.

## Decision

- **Only the timer pages carry the app.** `timer-app.svelte` links the manifest and registers the service worker on `/timer` and its subpages. Readers of the notebook download nothing extra. SvelteKit's own registration is off (`serviceWorker.register` in `svelte.config.js`), because it would run on every page.
- **The scope is the whole site**, so 回筆記首頁 stays in the app window. Notebook pages are not saved; `+error.svelte` says so when there is no network.
- **The timer pages are prerendered.** They have no server data, and a prerendered page names every script and style it needs. The service worker saves each page, what it names, and what those scripts open with `new URL(…, import.meta.url)`, which is how the scrambler worker and its `.wasm` are found. SvelteKit's `build` list has no worker files, and the server build gives the worker another hash, so neither can be used for this. The error page and the fonts are added from `build` by name. All of it is about 0.9 MB before compression. cubing.js, the fallback scrambler, is left out.
- **Pages come from the network first**, so a new version shows at once, and from the saved copy after 3 s without an answer, on a failure or on a 5xx. Files under `/_app/immutable/` have a hash in their name and come from the saved copy first.
- **One cache per version.** A new service worker saves its own set and waits until the old pages are closed before it drops the old one, so an open timer never loses its files.
- **The timer fonts come from npm** (`@fontsource-variable`), Latin part only, in place of Google Fonts, which the first visit could not have saved. The font of the notebook in `app.html` still comes from Google and blocks drawing, so the service worker gives up on that stylesheet after 3 s too.
- The manifest is requested with credentials, because Vercel previews are behind a login.

## Consequences

- On iPhone and iPad the installed app has its own storage. Solves made in Safari do not appear in it; 備份成績 in Safari and 匯入成績 in the app bring them over. Chrome shares one storage between the two.
- A script that opens a file in another way than `new URL(…, import.meta.url)` is not saved. After changing how the scrambler loads, check it: `npm run build && npm run preview`, open `/timer`, stop the server, and reload.
