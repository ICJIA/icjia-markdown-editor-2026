# Changelog

All notable changes to ICJIA Markdown Editor 2.0 will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.13.0] - 2026-12-26

### Changed

- **The guided tour no longer opens by itself.** A first visit now opens on the editor, with nothing in front of it. The tour opens from **Take Guided Tour** in the status bar, as before.

### Added

- **A link that opens the tour:** `/?tour=start`, for an email or a help page. It works for someone who has already seen the tour.
- **`/?tour=false`** marks the tour as seen in that browser. It matters only if automatic opening is ever turned on again (`autoStart` in `app/config/tour.ts`).

### Fixed

- **Closing the tour lost the keyboard's place.** Focus now returns to the button that opened the tour or, when a link opened it, to the Tour button.
- **"Take Guided Tour" was too pale to read comfortably.** Where its white text sits, it measured as little as 4.42:1 against the blue, and WCAG AA asks for 4.5:1. The blue is darker now, and the text is at least 7:1 on every part of it, which is AAA. axe-core cannot measure text on a gradient, so the audits had not reported it; a browser test now works it out.
- The message read to screen readers when the tour is closed said its button is in the header. It is in the status bar.

## [1.12.2] - 2026-12-16

### Fixed

- **The tutorial gave the wrong shortcut for Inline Code.** It said ⌘E / Ctrl+E, which does nothing; it is ⌘` / Ctrl+`.

## [1.12.1] - 2026-12-16

### Fixed

- **Block Quote's shortcut quit the browser on a Mac.** It was ⌘Q, and the guided tour taught it. It is now ⌘⇧9 / Ctrl+Shift+9, next to the two list shortcuts. Ctrl+Q still works on Windows and Linux.
- **A file that could not be opened gave no visible reason.** A file over 10 MB, or one the browser could not read, was reported to screen readers only. A banner now says what went wrong and stays until it is closed or another file is chosen.

### Changed

- The README starts with the social image, above the title and badges.

## [1.12.0] - 2026-12-16

### Added

- **Previous draft.** The editor holds one saved draft, and anything that replaced the whole document replaced that draft too. The document being replaced is now kept in this browser, and a **Previous draft** button in the status bar brings it back, after a reload as well. The two swap places, so restoring loses nothing either. If the browser has no room for the copy, the editor asks before replacing anything. "Delete the draft" in recovery mode deletes both.

### Fixed

- **Opening a file destroyed the saved draft** about two seconds later, without warning.
- **"Display Markdown Tutorial" followed by "Start Editing" destroyed the saved draft** with placeholder text. 1.10.0 protected the draft from the tutorial, but not from the button that clears the tutorial. Showing the tutorial also saves first, so the last two seconds of typing are no longer dropped.
- **Bold, Italic and Inline Code only ever added.** Pressing Bold twice gave `****text****`; now the second press removes it, from the toolbar and the keyboard alike.
- **`yarn serve:dist` listened on every network interface.** It now listens on localhost only.

## [1.11.2] - 2026-12-09

Major dependency upgrades, one at a time, each checked with lint, typecheck, the unit tests, a production build and the browser tests before the next.

### Changed

- **markdown-it 14 → 15, markdown-it-anchor 9 → 10.** markdown-it 15 ships linkify-it 6, which stopped auto-linking addresses typed without a scheme (`www.icjia.illinois.gov`, `example.com`). The parser turns that back on, so drafts written earlier render as they did. linkify-it 6's other change is kept: the `user:password@` part of a URL is no longer made part of a link. Unit tests pin both. linkify-it 6 also cuts a link short where it stops matching — `http://user:pw@host` became a link to `http://user`, and a URL past 10,000 characters a link to its first 10,000 — so a link that stops mid-URL is now left as plain text rather than pointing somewhere the author never wrote. Rendering the tutorial and an edge-case corpus — dangerous URL schemes, entities, raw HTML, footnotes, KaTeX, heading anchors — through the parser and the sanitizer gives identical HTML before and after, except that inline code is now kept in image alt text (``![alt `code`](i.png)`` used to drop it). markdown-it now bundles its own types, so `@types/markdown-it` is gone.
- **vue-router 4 → 5.** Nuxt 4.7 already depended on 5; the app's own `^4` entry hoisted 4.x to the top level, so vue-tsc could not find the Volar plugin Nuxt configures and warned on every typecheck and build. The app never navigates by route name, so v5's stricter named-route handling does not apply.
- **VueUse 14 → 15.** The removed APIs (`templateRef`, the old timer options) are not used; the auto-save debounce keeps its `debounce`/`maxWait` options.
- **@nuxt/fonts 0.13 → 1.** The same sixteen faces, all self-hosted, now under `/_nuxt/fonts/` and WOFF2 only. A font that cannot be downloaded now fails the build instead of shipping without it.
- **TypeScript 5.9 → 6.0, not 7.** TypeScript 7, the native compiler, no longer ships the JavaScript API that vue-tsc and typescript-eslint are built on: the typecheck cannot start and lint refuses it. 6.0 is the last JavaScript release and the bridge to 7.
- **Node 22.22.2+, 24.15+ or 26+.** jsdom 31 and Vitest 5 require them and exclude Node 25, and Yarn refuses to install on anything else, so `engines` and the README now say so (was 22.19 / 24.11).
- **Vitest 4 → 5, jsdom 29 → 31, @nuxt/test-utils 3 → 4, @nuxt/devtools 3 → 4** (development only).
- **The Vite deprecation warning for `css.devSourcemap` is gone.** Nuxt 4.7 still sets that option itself; a small Vite plugin in `nuxt.config.ts` moves Nuxt's value to `dev.sourcemap.css`.

### Fixed

- **The browser tests could test another project.** They served `dist/` on port 4173, Vite's default preview port, and reused any server already listening there. With another project's server on that port, 37 of 38 tests failed in a way that looked like a broken build. They now use port 4317 (`PLAYWRIGHT_PORT` overrides it) and always start their own server.

## [1.11.1] - 2026-12-09

Clears every open Dependabot alert (19, eleven of them high). `yarn audit` now reports no advisories.

### Security

- **DOMPurify 3.4.17 → 3.5.1** (GHSA-hrxw-jjj6-2g2j, GHSA-qm7q-q8h9-jg8q). Both are `SAFE_FOR_TEMPLATES` bypasses; the editor does not use that mode, so it was not exposed, but this is the sanitizer every preview passes through and it should be current.
- **KaTeX 0.16.47 → 0.19.1** (GHSA-238p-pmpm-9mq7), the one advisory in shipped code. `@traptitech/markdown-it-katex` still declares `katex ^0.16`, so a `resolutions` entry overrides it. The plugin only calls `renderToString`; 0.18 prefixed KaTeX's internal CSS classes and 0.19 routes missing-glyph warnings through `strict`, neither of which this editor depends on, and the stylesheet and fonts come from the same package as the markup.
- **Nuxt 4.6.4 → 4.7.1**, which brings nitropack 2.14 and `@vercel/nft` 1.11.22.
- **Build tooling pinned with `resolutions`:** `tar` 8.1.5 (ten advisories, nine high, via nitropack → `@vercel/nft` → `@mapbox/node-pre-gyp`, which still declares `tar ^7`), `minimatch` 11.0.12, `glob` 14.0.9, `terser` 5.51.4 and `esbuild` 0.28.2. None of these reach the browser; they run on a developer's machine and on the build server.

## [1.11.0] - 2026-11-10

The four items that headed the roadmap after the 1.10.0 red/blue exercise: rendering off the main thread, a Content-Security-Policy that no longer permits inline script, the dependency advisories, and tests that run in a real browser, in CI.

### Changed

- **The preview is rendered in a Web Worker, under a time budget.** Parsing, KaTeX and syntax highlighting all ran on the main thread, so one pathological document froze the tab — and because the document is auto-saved, reloading restored the freeze. That was finding 9 of the red/blue exercise and the one left open in 1.10.0. Parsing now happens in `app/workers/markdown.worker.ts`, scheduled by `utils/markdown/render-queue.ts`: newer content supersedes anything still waiting, so a slow document costs one render per pause in typing rather than one per keystroke; a render that outlives ten seconds is abandoned by terminating the worker, which is the only way to stop synchronous code; and the next request starts a fresh worker, so one bad document does not disable the preview for the session. The worker has no DOM, so it returns unsanitized HTML and the main thread runs it through DOMPurify before it is assigned to anything — `sanitizeHtml` is now the single route by which parser output becomes displayable. Two costs the worker cannot take over are sanitizing and inserting the result, and both scale with the output rather than the input (80 KB of inline math becomes 7.7 MB of markup), so output past 4 MB is not displayed. In either case the preview says *"Preview paused"*, that the text is safe, and what still works, and comes back by itself when the document changes. The heading outline and the heading check are computed from the same parse in the worker, which removes a second main-thread parse of every document. Browsers without workers fall back to rendering in place.
- **`script-src` no longer contains `'unsafe-inline'`.** It was there because Nuxt writes three small scripts into each page — an import map, the colour-mode bootstrap and its runtime config. But `'unsafe-inline'` permits *any* inline script and any `onerror=`-style attribute, which is exactly what a sanitizer bypass would inject: the policy that exists to back the sanitizer up would not have stopped the one attack it is there for. `scripts/csp.mjs` now runs as the last step of `yarn generate`, hashes the inline scripts in every generated page, and writes the policy into `dist/_headers` with those hashes in place of `'unsafe-inline'`. A browser test confirms the result: a script element and an `onerror` handler injected directly into the live page — what a bypass would amount to — are both refused. The policy moved out of `netlify.toml` because it cannot be a fixed string; the reasoning for each directive moved with it. The build fails if the policy cannot be written, since a site deployed with no policy is worse than a build that stops. `style-src` keeps `'unsafe-inline'`: KaTeX positions every glyph with an inline style.
- **Dependencies upgraded; advisories went from 185 to 11, none high or critical.** Nuxt 4.5.2 → 4.6.4, Vite 8.2 → 8.3, Vue 3.5.45, Nuxt UI 4.12, Playwright 1.65, axe-core 4.14. The 6 critical and 83 high advisories were all in build and development tooling Nuxt pulls in — `simple-git`, `shell-quote`, `node-forge`, `undici`, `devalue`, `seroval`, Vite's dev server — which never reaches the browser but does run on a developer's machine and on the build server. What remains is low or moderate with no fixed release in range: nitropack's `glob` and `deepmerge`, ESLint's `minimatch`, a Windows-only `esbuild` dev-server issue, and KaTeX's low-severity advisory, the only one in shipped code, which needs an existing prototype pollution to matter and is fixed only in 0.18, a release the markdown-it KaTeX plugin does not yet support.

### Added

- **Recovery mode: `/?recover`.** Opens the editor without opening or rendering the saved draft, and without saving anything, so a draft that stops the editor from working cannot stop the author from getting it back. A banner describes the draft and offers to download it — written straight from storage to `recovered-draft.md`, deliberately bypassing the editor and the renderer — open it normally, or delete it. The header shows "Recovery mode — not saving" in place of the countdown. The worker should make this unnecessary; it exists because "should" is not a recovery plan. One trap worth recording: the flag is read from the Navigation Timing entry, not `location.search`. While Nuxt hydrates a prerendered page its router briefly rewrites the address bar to the prerendered path, without the query string, and auto-save initializes inside that window — so `location.search` was empty exactly when it was read, and recovery mode silently did nothing in a production build. The browser tests caught it.
- **Browser tests, 38 of them, against the production build.** `yarn test:browser` runs Playwright against `dist/`, served by `scripts/serve-dist.mjs` with the headers Netlify sends, so the policy, the worker and a real CSS engine are all part of what is tested. jsdom has none of the three, which is how four `position:fixed` bypasses and 1.8.0's `<style>` leak passed the unit tests. The suite replays the red/blue attacks and asserts on what the browser *computes* — `position` and `z-index` after layout, requests that leave the page, scripts that run — rather than on markup; checks that a draft survives the tutorial reset and the reload; exercises recovery mode; downloads an HTML export and opens it from disk the way a recipient would; and runs axe-core at AAA on the Technical Details page, the recovery banner and the preview-paused notice.
- **CI.** `.github/workflows/ci.yml` runs lint, typecheck, the unit tests, the build, the browser tests and the accessibility audit on every pull request and on `main`, and a second job fails if a high or critical advisory appears in a runtime dependency. Nothing had run automatically before.
- **`yarn serve:dist`.** The honest way to preview a build. `npx serve dist` sends no security headers, so a page can work there and be broken in production by its own policy.

### Fixed

- **Two controls whose spoken name did not contain their visible label** (WCAG 2.5.3, Label in Name — it matters to someone using voice control, who says what they see). The mobile menu button reads "Format" and was named "Toggle formatting menu"; the status-bar link added in 1.10.0 reads "How it works" and was named "How this editor works". axe-core 4.14 reports this where 4.13 did not, which is how the upgrade surfaced it.
- **The lockfile and `package.json` disagreed.** 1.10.0 raised the minimum versions of DOMPurify and markdown-it in `package.json` by hand, leaving a lockfile that `yarn install --frozen-lockfile` rejects. Netlify's plain `yarn install` repaired it silently on each build; CI's frozen install would not have.

### Notes

- 262 unit tests in 12 files (24 new: the render queue against a fake worker, including the time budget, stale results and recovery; and the policy generator) and 38 browser tests. `yarn lint` and `yarn typecheck` are clean. On the production build served with production headers: the editor passes the project's AAA audit with zero violations, and Lighthouse scores 100 for performance, accessibility, best practices and SEO on desktop for both pages.
- Chromium reports a Content-Security-Policy violation whenever *any* parser creates an inline event-handler attribute, including the inert document DOMPurify parses into, where nothing can run. With `'unsafe-inline'` gone, a document containing `onerror=` therefore logs a console error as it is sanitized. Nothing ran; the message is the policy refusing a handler the sanitizer was already removing. The Technical Details page defers sanitizing its own attack samples until the visitor asks to see them, so it loads without one.
- Copy HTML and Download HTML still render on the main thread. They are one-off actions the author asks for, but they will be slow on exactly the documents that pause the preview; moving them into the worker is on the roadmap.
- The time budget is unit-tested against a fake worker, not in a browser: since markdown-it 14.3.3 no real document is known that takes ten seconds to parse. The output cap, which is what the inline-math case actually hits, is tested in the browser.

## [1.10.0] - 2026-11-10

### Security

A red team / blue team exercise against 1.9.4. The threat is the one the editor has always had: a markdown document that someone else wrote, opened by a researcher, rendered with raw HTML enabled, and exported as a file that gets emailed on. The red side worked from the source and a local build — an independent review ran about 45 payloads through the real render pipeline, and a second pass ran 18 more in headless Chromium against the running app, because jsdom has no CSS engine and cannot see a layout attack. Nothing was sent to production beyond reading its response headers. **No payload executed script, read a draft, or reached outside the preview pane.** Nine things were found: six are fixed here, one that was not exploitable is hardened anyway, one is accepted and one is open. The full table, with the attacks that were stopped, is in the README under *Security*.

- **The `position:fixed` filter could be bypassed four ways.** It was a pattern that looked for the words `fixed` and `sticky` after `position:`, and CSS does not require them to be spelled that way. `pos\69tion:fixed` and `position:\66ixed` (CSS escapes), `--p:fixed; position:var(--p)` (a custom property), `position:var(--undefined,fixed)` (a `var()` fallback) and `position:-webkit-sticky` all passed through untouched, and in Chromium each computed to `position: fixed` — the first with `z-index: 99999` intact as well. `contain: paint` on the preview held, so the element stayed inside the pane: this was a sanitizer failure that the second layer absorbed, which is what the second layer is for. The pattern is replaced by `sanitizeStyleAttribute`, which reads the value one declaration at a time, as a browser does. `position` is kept only if it is `static`, `relative` or `absolute` — an allowlist, so there is no value left to be clever with; `z-index` is always dropped; and a style value containing a backslash is rejected whole rather than decoded, since nothing the renderer emits contains one and decoding would mean reimplementing the browser's tokenizer and trusting the copy. KaTeX's `position:relative` and tables' `text-align` are untouched.
- **A link to a named window kept a live `window.opener`.** `rel="noopener noreferrer"` was forced only where `target` was exactly `_blank`, because that is the case everyone knows. Browsers imply `noopener` for `_blank` alone: `<a href="…" target="report">` opened a page that could navigate the editor's tab somewhere else while the author read the new one. `<area>` takes `target` too. The hook now sets `rel` on any element carrying a `target`, overriding one the document supplied, and `netlify.toml` adds `Cross-Origin-Opener-Policy: same-origin` so the browser enforces the same thing if the sanitizer is ever wrong about it.
- **A `style` attribute could make a network request.** `style="background:url(https://…)"` fetched the moment the preview rendered — a read receipt carrying the reader's IP address, from a document they had only opened. Declarations whose value calls `url()`, `image-set()`, `image()`, `cross-fade()` or `element()` are now stripped, including when the URL is parked in a custom property.
- **Media elements passed the sanitizer.** `<video>`, `<audio>`, `<source>` and `<track>` are in DOMPurify's default allowlist. On the site the CSP already refused to load them (`media-src` falls back to `default-src 'self'`), but an exported file has no server and fetched them on open. Markdown has no syntax for media; all four are now forbidden.
- **Exported HTML files carry their own Content-Security-Policy.** The export's only protection was that its content had been sanitized on the way in. Each file now includes a `<meta http-equiv="Content-Security-Policy">` refusing script, plugins, frames, connections, form submission and `<base>`. It is a deny-list rather than `default-src 'none'` on purpose: a report saved beside its figures must still be able to show `<img src="fig1.png">`.
- **markdown-it could be stalled, and auto-save made it stick.** 14.3.1 had three quadratic-time paths. A single multi-line link reference definition took 306 ms at 156 KB, quadrupling with each doubling — minutes for a file well inside the 10 MB upload limit — and because the document is auto-saved, reloading the page restored the same freeze. Upgraded to 14.3.3, where the same input takes 10 ms. DOMPurify moved from 3.4.15 to 3.4.17, past five advisories; none was in a mode this app uses (`IN_PLACE`, `SAFE_FOR_TEMPLATES`, `PARSER_MEDIA_TYPE`), but the sanitizer is the one dependency where that is not a reason to wait.
- **`<dialog>` and the popover attributes are removed.** Not exploitable: neither can open without script or a `<button>`, and both of those were already gone. But they are the two ways HTML can ask for the browser's top layer, which sits above everything and is not clipped by `contain: paint`, so they are forbidden before a future browser lets them attach to something that is allowed.
- **The table builder's HTML preview is a containing block too.** It renders sanitized HTML like the main preview but lacked `contain: paint`, which 1.9.0's notes already called out.
- **Accepted: a remote image is a read receipt.** `![](https://…)` tells the image's host that the document was opened, in the preview and in an exported file. Blocking it would block every figure an author references by URL, which is why the CSP allows `img-src https:`. It is now documented in the README and explained on the Technical Details page; click-to-load for documents opened from a file is on the roadmap.
- **Open: a document of mostly inline math is slow.** 20,000 `$x$` in 80 KB took 2.6 s and produced 7.7 MB of HTML, and auto-save brings it back on reload. KaTeX's own expansion limit held against a `\def` bomb. Slow rather than unsafe, and cleared by clearing site data; rendering in a worker with a time budget, plus a recovery mode that opens the editor without restoring the draft, is the roadmap's first item.

Fifteen regression tests cover the fixes. Every payload was confirmed in Chromium against 1.9.4 first and re-run against this build after: each `position` variant now computes to `static`, the named-target link carries `rel`, and the style and media requests no longer leave the browser.

### Fixed

- **"Display Markdown Tutorial" destroyed the draft it promised to keep.** The confirmation reads *"Your auto-saved content is preserved. Reload the page to restore it."* It was not. The tutorial is non-empty content like any other, so the change watcher saved it over the draft two seconds later — and the reload the dialog recommends fires `beforeunload`, which saved it again. Reproduced in Chromium: reload after four seconds, or after a fifth of one, and the draft was gone either way. Found while checking the tour's description of the button against what the button does. A save now refuses to replace a stored draft with the unmodified tutorial (`isTutorialOverwrite`, with five tests); the moment the author changes a character it is their document and saves normally. The dialog and the tour step now say what happens: the draft is kept until the tutorial is edited.
- **The guided tour taught two shortcuts that do something else.** Insert Table was shown as ⌘T / Ctrl+T, which opens a browser tab; it is ⌘⌥T / Ctrl+Alt+T. Download was shown as ⌘⇧S; it is ⌘S. The auto-save step said "every 30 seconds" where the editor saves two seconds after a pause, and the reset step warned that it "will delete all your current work", which was the opposite of what its own dialog said. The tutorial text sent readers to a Tour button "in the header"; it is in the status bar.
- **The skip link did nothing outside the editor.** It looked for the editor's scroller, which only the editor page has. On any other page it now targets `<main id="main-content">` and reads "Skip to main content".
- **Every page declared the site root as its canonical URL.** Correct only while there was one page. The canonical and `og:url` now follow the route.

### Added

- **A Technical Details page, at `/technical-details`.** A plain-language explanation of how the editor works and why it exists, for people who do not write software, linked from the status bar. Its panels are not illustrations: the opening demo is the editor's own parser and sanitizer; a four-step walkthrough shows the real intermediate output as one passage — with a line that should not be there — goes from keystroke to preview; a heading check runs the real linter; a card reads this browser's saved draft and reports its size and age without changing it; and an attack lab replays nine payloads from the exercise above against the copy of the editor running on the page. Dark only, by design. Audited before release on a production build served with the production headers: zero axe-core violations at AAA with best-practice rules on, at desktop and mobile widths; Lighthouse 100 for performance, accessibility, best practices and SEO on desktop, and 100 for the latter three on mobile; no console errors, no Content-Security-Policy violations and no third-party requests.
- **Screenshots in the README**, under `documentation/screenshots/`, and a *Security* section and a *Roadmap*.

### Changed

- **`softwareVersion` in the structured data is read from `package.json`.** It had drifted from the release twice. `dateModified` is still set by hand.
- **`engines` now states what Nuxt actually requires**, `^22.19.0 || >=24.11.0`. It and the README both said Node 20, on which the installed Nuxt does not run.
- **README corrections.** The unit-test count (238 across 10 files, was 216). "System preference detection" for the colour mode, which `nuxt.config.ts` has never done — it is dark by default and remembers the choice. `yarn test:a11y` described as auditing the dev server, when with a checked-in results file it prints that file and audits nothing; `yarn test:a11y:fresh` is the command that audits. The tour configuration table listed defaults for two required fields and documented a deprecated `shortcut` property in place of `shortcuts`. The project structure omitted `app.vue`, the plugins directory, the stylesheets and the root tooling. `public/llms.txt` still described a 25-step tour and a ⌘T table shortcut.
- **One more self-hosted font.** Bricolage Grotesque, in two weights, for the Technical Details page's headings. Like Inter and JetBrains Mono it is downloaded at build time and served from this origin, so `font-src 'self'` is unchanged.

### Notes

- `yarn audit` still reports advisories in build and development tooling that Nuxt pulls in (vite, nitropack, node-forge and others). None of it ships to the browser — the deployed site is static files — but it runs on a developer's machine. Upgrading Nuxt past 4.6.3 clears it and is on the roadmap rather than in this release, to keep a security release from also being a framework upgrade.
- The checked-in `tests/a11y/a11y-results.json` is the production run of 10 November, taken against this release once it was deployed: zero violations at AAA. The Technical Details page, which the script does not cover, was audited on production separately the same day with the same result.
- Block Quote is bound to ⌘Q, which macOS reserves for quitting the browser. Not changed here; it is on the roadmap.

## [1.9.4] - 2026-09-16

### Fixed

- **Every file from *Download HTML* opened as a blank page.** Found by the health and accessibility checks of 16 September 2026. The export template set `body { background: #0d1117 }` and then `.markdown-body { background: transparent }` — but `<body>` *is* `.markdown-body`, and at class specificity the transparent rule won, while the inlined `github-markdown-dark.css` still coloured the text `#f0f6fc`. With nothing painting the page, the browser's white canvas showed through: body text measured **1.09:1**, headings 3.1:1, in a light- or dark-mode browser alike, since the stylesheet's `color-scheme: dark` sits on the body rather than the root. Only tables and code blocks, which bring their own backgrounds, stayed legible. It shipped in 1.8.0, the release that inlined the dark stylesheet and put *Download HTML* in the toolbar — before that the export function had no button — so affected files date from 8 September 2026. Anyone who sent one should send the Markdown, or print the HTML file to PDF: printing was fixed in 1.9.0 and was never affected.

  The rule is gone; the embedded stylesheet's own `.markdown-body` background now paints the page. Verified by downloading a report with a heading, list, table, R code, inline math and a blockquote from a production build through the toolbar, and opening the file as a recipient would: page `rgb(13, 17, 23)` in both a light- and a dark-mode browser, body text and headings at **17.39:1**, printing unchanged at 15.8:1.

  The existing export tests guarded print contrast only, which is how this passed them. Two new tests read the screen cascade the way a browser applies it — every `.markdown-body` rule in document order, last declaration winning — and fail if the page background is transparent or body text falls below 4.5:1. Both fail against 1.9.3's template and pass now. `yarn lint`, `yarn typecheck` and `yarn test:run` (218 tests) are clean.

### Changed

- **`softwareVersion` in the structured data had drifted to 1.8.0.** It and `dateModified` in `app/plugins/seo.ts` now match this release.

## [1.9.3] - 2026-09-09

### Changed

- **Client source maps ship with the build.** Lighthouse reported their absence under `valid-source-maps`, and without them a stack trace from a researcher's browser points at minified names and is no use for support. The source is already public — this is an MIT-licensed project that links its own repository from the status bar — so there is nothing here to disclose. Two settings had to agree: Nuxt's `sourcemap.client`, and an explicit `vite.build.sourcemap: false` that would otherwise have overridden it. Server maps stay off, since `netlify-static` prerenders and deploys no server for them to describe.

  The cost is deploy size: `dist` goes from 6.8 MB to 16.3 MB, of which 9.5 MB is maps. There is no cost to a visitor — a browser fetches a `.map` only when devtools is open, which is why the performance score is unchanged at 100. If the deploy size matters more than the stack traces, `sourcemap.client: 'hidden'` emits the maps without the `sourceMappingURL` comment, and reverting the block restores the previous behaviour.

## [1.9.2] - 2026-09-09

### Added

- **The guided tour covers the status bar's three panels.** A step for the document outline and one for the heading check, and the word-count step rewritten: it described a hover target for line and paragraph counts, which is no longer what that control is — it is a button that sets a word goal. The tour ran left to right along the status bar and stepped straight from the word count to the tour button, past two controls a first-time author would otherwise have to find on their own. Tour version bumped to 8, so anyone who completed the old tour is offered the new one.

## [1.9.1] - 2026-09-09

### Changed

- **The accessibility audit can point at the deployed site.** It was hardwired to `http://localhost:3000`, which is the one target that cannot see a production-only failure — 1.8.0 shipped with every icon missing because Nuxt Icon defaults to a server bundle a static deployment has no server to serve, and no amount of auditing `localhost` would have caught it. `yarn test:a11y:prod` audits `https://markdown.icjia.cloud`; `--url=` or `A11Y_TARGET_URL` points it anywhere else, a deploy preview included. The results file records the target that produced it, renaming `devServerUrl` to `targetUrl`, so a cached report cannot be mistaken for one taken against a different site.
- **Production audited.** `https://markdown.icjia.cloud` reports zero axe-core violations at WCAG 2.1 AAA across dark and light modes at desktop, tablet and mobile widths, with keyboard navigation and ARIA landmarks passing. Lighthouse scores 100 for accessibility, best practices and SEO on both desktop and mobile, and 100 for performance on desktop. The checked-in `tests/a11y/a11y-results.json` is that run.

### Fixed

- **README corrections.** The guided tour was described as 25 steps in three places; it has 19, which the README's own progress example ("1 / 19") and its own numbered list already said. The unit-test count was frozen at "35 tests: markdown, table builder" and is now 216 across 10 files. Find & Replace was listed as not implemented, though `@codemirror/search` has provided it on Cmd/Ctrl+F all along. axe-core was cited as 4.10; it is 4.13. The project structure omitted a dozen files added since it was written, and still credited `useAccessibility` with a focus trap that 1.9.0 removed. Lighthouse optimisation and production deployment were both listed as pending.
- **The accessibility section no longer implies the audit is exhaustive.** It now says what axe-core does not check — live regions that announce on every keystroke, and anything hidden behind `v-show` — since a clean report on both was exactly what hid three serious defects until 1.9.0.

## [1.9.0] - 2026-09-09

### Fixed

- **The editor no longer talks over the author using a screen reader.** Three elements were live regions whose content changes as you type, and each re-announced itself continuously. The preview pane carried `aria-live="polite"` while `v-html` replaced its entire subtree on every debounce tick, so the whole rendered document was queued for announcement 150ms after each pause in typing. The status bar's `role="status"` — which implies `aria-live` *and* `aria-atomic`, so the element is re-announced in full on any change — had been scoped to `.status-left` to spare the heading-issue count, but `.status-left` is where the word count and reading time live, the two values that change most. And the header's auto-save indicator wrapped a countdown that ticks once a second, announcing "Next save: 29s", "28s", "27s" for as long as the editor was open. None of the three is a live region now. Announcements that are genuinely events — a save, a copy, a file load — still go through the announcer in `app.vue`, at the moment they happen. No automated checker reports this: axe-core has no rule for an over-chatty live region, which is why the AAA run stayed green through all three.
- **Exported HTML printed as invisible text.** Inlining `github-markdown-dark.css` to make exports self-contained (1.8.0) left the template's `@media print` block dead: it sets `body { color: black }` at specificity 0-0-1, and the inlined `.markdown-body { color: #f0f6fc }` applies to the same element at 0-1-0 and wins. Measured in Chrome, body text printed at **1.09:1 against white paper**, links at 3.1:1, blockquotes at 2.91:1. Since the previous CDN stylesheet switched on `prefers-color-scheme`, this was a regression for anyone on a light-mode OS. The print rules are now written at class specificity in GitHub's light palette: body text 15.8:1, links 5.2:1, blockquotes 6.1:1, code blocks 14.8:1.
- **Auto-save could replace a document with an empty one.** The window-blur and page-unload handlers saved unconditionally, while the interval and the debounced watcher both refused to persist empty content. So select-all, delete, switch tabs, and the stored record became empty — on the next load there was nothing to restore and the author got the tutorial back instead of their work. A save now refuses any write that would replace stored content with an empty document.
- **Two tabs silently erased each other.** Both write one storage key, so whichever saved last won and the other tab's document was gone. A tab now follows another tab's save only when it has nothing unsaved of its own; a tab being actively edited keeps its work.
- **Auto-save failing looked exactly like auto-save working.** Running out of storage was announced to screen readers and to nobody else — the header kept counting down to a save that would never happen. The indicator now shows an explicit "Not saving — download your work" state.
- **The auto-save countdown did not correspond to anything.** A content-change save reset the displayed countdown without touching the 30-second interval, so the two drifted apart. Both now derive from the last save, which makes the display true by construction rather than by coincidence.
- **⌘S and ⌘O stopped working with Caps Lock on.** Both branches compared `event.key` against a lowercase letter, and with Caps Lock the key is `'S'`. The shortcut stopped matching, `preventDefault()` never ran, and ⌘S fell through to the browser's own Save-page dialog.
- **Toggling scroll sync announced the opposite of what happened.** The announcement read the shared state after toggling it, with the ternary the wrong way round, so enabling sync said "Scroll sync disabled". The visible toolbar label was correct throughout, so this was wrong only for the people relying on the announcement.
- **`position: fixed !important` survived sanitization.** The pattern stripping escape-the-pane CSS required the declaration to end immediately after `fixed`, so any trailing token carried it through — `!important` and a CSS comment (`position:/**/fixed`) both did. `z-index` was unaffected only because its pattern already ran to the semicolon. Each alternative now matches the whole declaration, and comments are removed before matching. `contain: paint` on the preview meant this was never exploitable there, but the table builder's HTML preview has no such containment.
- **Table cells silently dropped a backslash before a pipe.** `escapeCell` escaped the pipe but not the backslash, so an author's `a\|b` was written as `a\\|b` — an escaped backslash followed by a bare pipe. The row survived; the backslash did not.
- **The cursor position was never updated.** `updateCursorPosition` had no callers, so the shared `cursorPosition` sat at line 1 for the life of the session. The editor already computed the line for scroll sync; it now reaches the shared state too.

### Added

- **Document outline.** The status bar reports the document's heading count and expands into a navigable outline: every heading, indented by level, click to jump to its line, with the section the cursor is in marked. It is built from the same heading parse as the linter — extracted to `utils/markdown/heading-tokens` so the two cannot disagree about what a heading is or what it is called. Raw HTML headings appear in neither, for the reason already documented on the linter.
- **Word-count goals.** The status-bar word count is now a control: click it to set a target, and it shows progress towards it with a bar and a percentage. With no goal set it reads exactly as it did before. The percentage floors rather than rounds below the target, so 1,499 of 1,500 words reads 99% — telling an author they are finished when they are not is the one thing a progress indicator must not do. The target is remembered between sessions under its own storage key, so clearing a draft does not clear the goal and a goal can never make an auto-save record unreadable.

### Changed

- **Exported HTML is named after its first heading.** `<title>` was the constant "Exported Document", which is the browser tab, the bookmark, and the header a browser stamps on every printed page.
- **The export no longer ships fonts a document does not need.** Whether to embed the KaTeX and highlight.js stylesheets was decided by searching the rendered HTML for the substrings `katex` and `hljs`, so a report that merely mentioned either in prose carried twenty webfonts — roughly 400 KB on a file budgeted at 22 KB. It now matches the class attributes the renderers actually emit.
- **Raised the status-bar panels to AAA.** The secondary labels in the outline and heading-issues panels measured 5.71:1 — AA, but short of this project's target. Both panels are `v-show`-hidden, so the axe run never saw them; every string in both, in both themes, is now checked and clears 7:1.
- **The accessibility audit can no longer report a clean run it did not perform.** Dismissing the first-visit welcome dialog was best-effort: a fixed 1.5-second wait, then a silent skip if the dialog was not there yet. On a slow start axe ran with the dialog open and the header `inert`, which it walks straight past — producing a zero-violation report for a page it never fully examined, indistinguishable from a real pass. The audit now waits for the dialog, asserts it is gone, and confirms the header is no longer inert before scanning; it fails loudly instead.

### Removed

- **`useFocusTrap` and `announceUrgent`, neither of which had a single caller.** Reka UI handles the modal focus traps. ESLint does not flag unused exports, so 109 lines of documented, plausible-looking accessibility code survived the 1.8.0 sweep — including a focus trap that filtered nothing for visibility, and so would have trapped focus onto a `display: none` button had anyone adopted it.

## [1.8.0] - 2026-09-08

### Security

- **The preview no longer lets a document act on the application.** DOMPurify's default allowlist is wider than a markdown preview needs, and three tags were being carried through into the rendered output. `<style>` was the significant one: a document-supplied stylesheet is not scoped to the preview, so opening or pasting one containing `<style>body{background:red}</style>` repainted the entire editor UI. `<form>` with an external `action` rendered a working, on-brand submission target inside the app, and a `style` attribute carrying `position:fixed` with a large `z-index` could cover the whole viewport. Sanitization now forbids `style`, `form`, `button`, `select`, `textarea`, `option`, `fieldset` and `legend`; strips `position:fixed`, `position:sticky` and `z-index` from `style` attributes; and drops any `<input>` that is not a task-list checkbox. Everything the preview legitimately needs is untouched — KaTeX positions glyphs with inline `position:relative` and `height`, tables carry `text-align`, and task lists keep their real checkboxes. Note the `<style>` leak does not reproduce under jsdom, which has no CSSOM for DOMPurify to sanitize, so the regression test for it is meaningful only in a browser.
- **The preview pane is now a containing block.** `contain: paint` on `.preview-content` means a positioned descendant cannot escape the pane even if the sanitizer above is ever bypassed.
- **Raw-HTML links opening a new tab now carry `rel`.** Markdown-authored links already got `rel="noopener noreferrer"` from the renderer; a literal `<a target="_blank">` in a document did not. A sanitizer hook now guarantees it on both.
- **Added a Content-Security-Policy and HSTS to the deployed headers.** The policy is written against this app's actual threat — untrusted markdown rendered with raw HTML enabled — rather than copied from a list: `form-action 'none'` makes an injected form unsubmittable, `object-src`/`frame-src`/`base-uri 'none'` close the plugin, framing and relative-URL-repointing vectors, and `connect-src 'self'` keeps an editor that makes no network calls that way. `script-src`/`style-src` need `'unsafe-inline'` for Nuxt's hydration payload and KaTeX's per-glyph inline styles; the reasoning for each directive is recorded in `netlify.toml`.
- **Refreshed the dependency tree.** Advisories went from 29 to 1 (a low-severity esbuild dev-server issue that only affects Windows). DOMPurify — the only flagged package that ships to the browser — moved past its IN_PLACE XSS fix, Nuxt moved past the server-island RCE and payload-cache disclosure, and the critical unauthenticated Nuxt DevTools RPC advisory is cleared. Removed `@types/dompurify`, a deprecated stub that DOMPurify v3 supersedes with its own types.

### Fixed

- **Download HTML was unreachable.** `handleDownloadHtml` existed and worked but was never wired to a control, so the export the README advertises could not be triggered from the interface. It is now in the Export group beside Copy HTML, and in the mobile menu.
- **Table builder cells containing `|` silently corrupted the table.** A cell holding `has | pipe` split into two cells, shifting every later cell left and dropping the last one off the end of the row — the content was lost, not just misrendered. Cell and header text is now escaped, and newlines are folded to spaces so a cell cannot break out of its row.
- **The tutorial's escaping table demonstrated the opposite of what it taught.** The Result column for the Asterisk and Underscore rows rendered as *italic text* instead of the literal `*text*` and `_text_`, because the escapes were consumed by the TypeScript template literal before markdown ever saw them. The Backtick row's Escaped cell rendered as a broken code span. All three now show what they claim.
- **Download filenames could lose their extension.** Sanitization ran after the extension was appended, so `a..md` became `amd` — a file no operating system associates with an application. The rules now run on the stem before the extension is added, and truncation leaves room for it. Extracted to `utils/filename.ts` so the behaviour is testable on its own.
- **Icons were missing in production.** Nuxt Icon defaults to a server bundle, which a static deployment has no server to serve; the pencil on the "Start Editing" button — the primary call to action for a first-time user — failed to load. The client bundle now scans the source and inlines the 98 icons the app uses.
- **`yarn lint` did not run.** The script invoked an ESLint that was never installed, against a config that did not exist, and exited 127. `@nuxt/eslint` is now configured, and the codebase is clean against it: the 20 errors it found on first run are fixed, including several unused declarations that turned out to mark dead code.

### Changed

- **`++inserted++` now renders as `<ins>`.** `markdown-it-ins` had been a declared dependency for some time without ever being registered, so the syntax rendered as literal text. It now sits alongside `==mark==` and `~~strike~~`.
- **HTML exports are self-contained.** They previously linked three stylesheets from cdnjs with no `integrity`, so an exported document rendered unstyled without a network connection and depended on a third party for its appearance — neither of which suits a file that gets emailed, attached to a record, or opened years later. Everything is now embedded. The cost is paid only where it buys something: a plain report carries the base stylesheet alone (~23 KB), the highlight.js theme is added only for documents with code, and the KaTeX stylesheet with its twenty webfonts only for documents with math. `downloadHtml` is async as a result, since those stylesheets load on demand rather than sitting in the editor's main bundle.
- **Raised light-mode text contrast to WCAG AAA.** Several muted colours measured 4.54:1 against AA's 4.5:1 — a margin of 0.04, where any future colour adjustment would have dropped them below AA without anyone noticing. `--color-text-muted` and the autosave, reading-time, tutorial-reset and GitHub labels moved from slate-500 to slate-600 (7.2:1); light-mode inline code moved from green-800 to green-900 (8.5:1); and the dark editor's heading and link colour moved to blue-200 so it clears 7:1 on the active-line highlight as well as the base background. `yarn test:a11y` now reports zero violations at AAA, where it had been reporting five and exiting non-zero.
- **Compressed `og-image.png` from 972 KB to 249 KB**, unchanged in dimensions and visually identical.

### Notes

- The checked-in `tests/a11y/a11y-results.json` had been stale since January and reported zero violations against code that had five. It now reflects a fresh run.
- `yarn upgrade` bumped Playwright, so `yarn playwright install chromium` is needed once before `yarn test:a11y` will run.

## [1.7.1] - 2026-07-09

### Changed

- **The heading linter no longer reserves `#` for the page title.** The editor serves more than CMS-published documents, so it no longer takes a position on the opening level: the first heading is never flagged, at any level — exactly matching axe-core's heading-order rule — and it sets the baseline for everything below. Mid-document h1s are also allowed, which axe does not flag either. Skipped levels and empty headings are still reported, and a bare `#` now reports as an empty h1 rather than a reserved-h1 error. Authors publishing through Strapi should still start at `##`, since Strapi supplies the `<h1>` page title; the README says so, the linter no longer enforces it.

## [1.7.0] - 2026-07-09

### Added

- **Heading hierarchy linter** — the status bar now reports headings that skip a level, sit at `#` (reserved for Strapi's page title), or are empty. Click the count to list issues and jump to the offending line. Parsing reuses the preview's `markdown-it` instance, so the linter never disagrees with the rendered output. Raw HTML headings are not checked.

### Changed

- The bundled markdown tutorial now opens at `##` rather than `#`, so it models the structure Strapi expects and lints clean on first load.
- `role="status"` is now scoped to the status bar's left group rather than the whole bar, so the heading-issue count is not announced on every keystroke.

### Fixed

- The linter no longer reports a heading as empty when its only content is a footnote reference (`## [^1]`). `markdown-it` gives a `footnote_ref` token an empty `content` even though it renders a visible `[1]` marker, so emptiness is now decided from token types rather than from joined text. The same fix covers headings whose only content is an image with alt text; an image with no alt text is still reported, since it gives the heading no accessible name.
- The `no-h1` suggestion now quotes the author's own source line, so it preserves footnote references, code spans, emphasis, and images. It previously rebuilt the text from tokens and silently dropped them — copying `Use "## Title"` for a `# Title[^1]` heading would have deleted the footnote reference. Multi-line setext headings are joined with a space rather than fused into one word. A heading nested inside a blockquote or list item is still reported, but without a quoted suggestion, since its source line carries the container's own prefix.

## [1.6.1] - 2026-06-10

### Fixed

- **Mobile header buttons (WCAG 2.5.8 target size + visual bug):** The ≤640px rule that hides the button text (`.view-mode-button span`) also matched the `UIcon` spans (`<span class="iconify">`), so on phones the View-mode and Tools buttons rendered as empty 12×12px gradient squares — failing Lighthouse/axe `target-size` and showing no icon at all. Labels now carry an explicit `.button-label` class (the pattern `ColorModeToggle` already used), and the buttons get a 2rem minimum target with a 1rem icon on mobile
- **Toast viewport (axe `presentation-role-conflict`):** The app.vue patch that swaps the Nuxt UI toast `<ol>` between `role="presentation"` (empty) and `role="list"` (toasts visible) left reka-ui's `tabindex="-1"` in place, making the presentational element focusable. The tabindex is now removed while empty and restored with `role="list"`, and the observer also re-corrects the attributes if reka-ui resets them
- **Header logo (axe `label-content-name-mismatch`, WCAG 2.5.3):** axe counts a non-empty image `alt` as visible text that must appear in the link's accessible name — `alt="ICJIA Logo"` was not in the title link's aria-label. The logo is decorative next to the visible title text, so it is now `alt=""`
- **Header logo (Lighthouse `third-party-cookies` + `inspector-issues`):** The header still hotlinked the logo from icjia.illinois.gov (the v1.6.0 self-hosting pass covered only the welcome modal), so browsers with Illinois SSO sessions attached MSIS auth cookies to the request and Best Practices dropped to 77. The header now uses the same self-hosted `/images/icjia-logo.png`, removing the last runtime third-party request

## [1.6.0] - 2026-06-10

### Performance

- **Bundle:** Replace the full highlight.js build (~190 languages, the bulk of a 2.1 MB chunk) with `highlight.js/lib/core` plus 18 registered languages researchers actually use (R, Stata, SAS, SQL, Python, JavaScript/TypeScript, JSON, YAML, HTML/XML, CSS, Markdown, Java, C, C++, C#, Bash, diff); unregistered languages degrade gracefully to escaped plain text
- **LCP:** Self-host the tutorial sample image and the welcome-modal ICJIA logo (previously fetched from Unsplash and icjia.illinois.gov at runtime); add explicit width/height to the logo
- **Rendering:** `useMarkdown` is now a shared module singleton — the preview pane, status bar, and exports reuse one render pipeline instead of instantiating three
- **Word count:** Statistics now compute from the debounced content instead of running ~17 regex passes over the entire document on every keystroke; logic extracted to pure, unit-tested `utils/markdown/text-stats`
- **Scroll sync:** Scroll handlers are requestAnimationFrame-throttled, the preview line search early-exits once past the viewport top, and listeners are guaranteed to attach once (each `useScrollSync()` caller previously registered duplicate handlers via its own element watcher)

### Fixed

- **Auto-save:** State is now module-level with reference-counted initialization — `AppHeader` and `EditorLayout` each instantiated a full auto-save instance, causing a duplicate restore dispatch into CodeMirror, doubled screen-reader announcements, and duplicate 30 s save intervals and window blur/beforeunload listeners
- **Auto-save:** Content changes save 2 s after typing pauses (at most every 10 s while typing continuously), closing the window where a crash could lose up to 30 s of work
- **Export:** Copied/downloaded HTML renders from the live editor content (was up to 150 ms stale); exported documents now include the KaTeX and highlight.js stylesheets so math and code blocks render styled
- **Security hardening:** `renderMarkdown` returns an empty string during SSR/SSG instead of unsanitized HTML (latent footgun — nothing prerenders markdown today, and the preview waits for client hydration)
- **Keyboard:** "Open table builder" moved from Ctrl/Cmd+T — which is browser-reserved and cannot be intercepted in Chrome/Safari/Firefox — to Ctrl/Cmd+Alt+T; all shortcut matchers now check the Alt modifier explicitly to avoid collisions. Toolbar button label, in-app tutorial content, README, and docs all updated to match (the tutorial's Download row also corrected from Ctrl+Shift+S to the actual Ctrl+S)
- **Upload:** The hidden file input is removed from the DOM when the change event fires with no file selected
- **Tour:** Focus-restoration race when the tour restarts within 50 ms of closing; dev-mode target-validation timer is now cleared on unmount
- **Tour:** Intro slides support ArrowLeft to navigate back, matching the tour overlay
- **Tools modal:** Tool links navigate natively instead of `@click.prevent` + `window.open` double-handling — middle-click and Cmd/Ctrl+click now work as expected

### Removed

- Dead code: orphaned `app/types/tour.ts` (superseded by `app/modules/tour/types.ts`), unused `codeBlockIndex` counter in PreviewPane, unused `scrollDebounce` config field, unused `openTool` action

### Testing

- New unit tests covering the syntax-highlight language registry contract, markdown text statistics, and the HTML export template

## [1.5.0] - 2026-03-23

### Added

- **SEO:** Canonical URL (`<link rel="canonical">`) and matching `og:url`, resolving the missing-canonical finding from meta-tag audits
- **SEO / AI readiness:** WebApplication JSON-LD structured data (Schema.org) — includes authorship (ICJIA as author and publisher), content-freshness dates, license, and software version
- **SEO / AI readiness:** `author` meta tag (Illinois Criminal Justice Information Authority)
- **AI readiness:** `llms.txt` describing the editor for LLM consumption (per llmstxt.org)

### Fixed

- **Security:** Sanitize code block language attribute to prevent XSS via crafted fenced code blocks
- **Security:** Add 10 MB file size limit on markdown file uploads to prevent browser tab crashes
- **Security:** Sanitize download filenames — strip path traversal, invalid characters, enforce max length
- **Race condition:** Move `copyStatusTimeout` from module scope to composable scope in `useExport`
- **Race condition:** Move scroll sync timer state to component-scoped refs in `EditorLayout`
- **Accessibility:** Change tool cards from `<article role="button">` to semantic `<a>` elements (ARIA compliance)
- **Accessibility:** Achieve WCAG AAA contrast globally — bump `--color-text-muted` from `#94a3b8` to `#cbd5e1` (7:1+ ratio) across status bar, blockquotes, autosave, strikethrough, and checked task text
- **Accessibility:** Fix Reka UI `aria-labelledby` mismatch in all three modals (Tools, Download, Table Builder) — patch dialog to reference actual title element IDs
- **Accessibility:** Remove broken `aria-describedby` reference from Tools modal dialog
- **Accessibility:** Add `inert` attribute to header and main content when any modal is open, preventing keyboard focus from escaping into hidden background
- **Accessibility:** Fix dark mode color toggle contrast — white text on slate gradient (7.1:1 ratio, was 3.1:1)
- **Accessibility:** Fix WCAG 2.5.3 "Label in Name" — ensure `aria-label` contains the exact visible text (including casing) for Start Editing, Tour, Tools, and Display Markdown Tutorial buttons
- **Accessibility:** Fix WCAG 1.3.1 empty list container — hide Nuxt UI toast viewport from accessibility tree when no toasts are visible
- **Resilience:** Disable auto-save and notify user when localStorage quota is exceeded

### Removed

- Dead code: unused `markAsEdited()` function in `useEditor`
- Redundant keyboard handler in `ConversionToolsModal` (now handled natively by `<a>`)

## [1.4.0] - 2026-03-20

### Added

- DOMPurify XSS sanitization on all rendered markdown HTML output
- Unit test suite with 35 tests (markdown rendering and table builder utilities)
- Vitest configuration with jsdom environment
- PDF Audit tool in the conversion tools modal (https://audit.icjia.app/)
- `yarn test:unit` script for running unit tests

### Fixed

- Bounded scroll sync retry to 10 attempts (previously retried indefinitely)
- Scroll sync timeout cleanup on component unmount
- Removed dead `highlight` callback superseded by custom fence renderer

## [1.3.0] - 2026-02-23

### Added

- Squish image compression tool in the conversion tools modal
- Open Graph image for social previews
- Comprehensive accessibility, security, and code quality improvements
- Privacy statement for Squish and Ipsumify in tools modal

### Fixed

- WCAG 2.1 AA accessibility improvements across components
- Security hardening for external links and code rendering

## [1.2.0] - 2026-01-31

### Added

- "Start Editing" button to clear tutorial content for new users
- Ipsumify placeholder text generator in tools modal
- Markdown explanations added to the guided tour
- ICJIA logo in header (clickable to scroll to top, with error fallback)
- Keyboard shortcuts for scroll sync toggle
- Comprehensive JSDoc documentation on all composables

### Fixed

- Toolbar and status bar layout improvements
- Tooltip positioning and navbar layout shift issues
- CodeMirror v6 type compatibility for undo/redo
- Tour modal welcome message and padding
- Copy to clipboard error handling
- Editor placeholder text after clearing default content

## [1.1.0] - 2026-01-30

### Added

- Interactive guided tour with 25-step onboarding (WCAG 2.1 AA compliant)
- Tutorial reset button to restore markdown tutorial content
- MIT license

### Fixed

- Scroll synchronization refactored for reliability
- Auto-save countdown display
- Onboarding overlay height and styling
- Siteimprove `<pre>` element compliance

## [1.0.0] - 2026-01-28

### Added

- Nuxt 4 project with CodeMirror 6 markdown editor
- Real-time twin-pane layout (editor + preview)
- Dark/light mode with system preference detection
- markdown-it with footnotes, task lists, strikethrough, mark, and KaTeX math
- Formatting toolbar (bold, italic, code, headings, lists, links, tables)
- Keyboard shortcuts (Cmd/Ctrl+B, +I, +1-6, etc.)
- Scroll synchronization between editor and preview
- Copy as Markdown or HTML to clipboard
- Download as Markdown or styled HTML file
- Upload Markdown files
- Word count, character count, and reading time in status bar
- Auto-save to localStorage every 30 seconds
- Table builder modal with visual grid editor
- Download modal with custom filename support
- Skip link and semantic HTML structure
- Screen reader announcements via `useAccessibility` composable
- Static site generation for Netlify deployment

[1.5.0]: https://github.com/ICJIA/icjia-markdown-editor-2026/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/ICJIA/icjia-markdown-editor-2026/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/ICJIA/icjia-markdown-editor-2026/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/ICJIA/icjia-markdown-editor-2026/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/ICJIA/icjia-markdown-editor-2026/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/ICJIA/icjia-markdown-editor-2026/releases/tag/v1.0.0
