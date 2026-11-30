# Research Race: cheat sheet

## How the pieces talk

Everything lives in `chrome.storage.local`. The popup, the background script and every research tab all read and write the same saved keys, and listen with `chrome.storage.onChanged` when something changes.

| Key | What it holds |
|---|---|
| `carParks` | List of car park names, e.g. `["STR", "MAC"]` |
| `currentLap` | The running lap: car park, minutes, start time, **end time** (`endsAt`), and `pausedLeft` (ms left) only while paused. `null` when no lap |
| `laps` | Every finished lap, with its car park, minutes and `endedAt` |
| `articles` | Every parked article: title, authors, date, DOI, source, URL, note, **car park, lap id, spot, `savedAt`** |
| `pitStop` | The waiting/running break: which lap it's for and when the break ends. `null` when no break |
| `lastCarPark`, `lastMinutes` | Remembered for next time |

---

## 1. Manifest (`manifest.json`)

**What it does:** Tells Chrome what the extension is (Manifest V3), what it may do (permissions), and which sites get the Park button (`matches`).

**Key lines:**
- `"manifest_version": 3` — if changed to 2, Chrome refuses to load it (V2 is retired).
- `"permissions": [...]` — remove `"alarms"` and the lap never ends; remove `"storage"` and nothing saves.
- `"matches": [...]` — remove a site and the Park button disappears from it; adding `<all_urls>` would let the code read every page she visits.

**Professor might ask:** *Why not `<all_urls>`?*
The content script can read everything on the pages it runs on. Limiting it to research sites means it never sees her email, bank, etc.

---

## 2. Lap timer (`popup.js` → `startLap`, `background.js` → `endLap`)

**What it does:** Starting a lap saves the time it will end and sets a Chrome alarm for that moment. When the alarm fires, the background script saves the lap and starts the pit stop.

**Key lines:**
- `endsAt: now + minutes * 60000` (popup.js) — this is the single source of truth. Change the math and every countdown and the alarm are wrong together.
- `chrome.alarms.create('rr-lap-end', { when: currentLap.endsAt })` (popup.js) — without it, the lap never ends.
- `if (alarm.name === 'rr-lap-end') await endLap();` (background.js) — rename the alarm in one place only and the pit stop never starts.

**Professor might ask:** *Why not `setTimeout` in the background script?*
Chrome puts Manifest V3 background scripts to sleep after ~30 seconds idle, which kills a `setTimeout`. Alarms are run by Chrome itself and wake the script up.

---

## 3. Badge (`background.js` → `updateBadge`)

**What it does:** Shows minutes left on the icon during a lap, **PIT** during a pit stop, nothing otherwise. A `rr-tick` alarm refreshes it once a minute.

**Key lines:**
- `Math.ceil((currentLap.endsAt - Date.now()) / 60000)` — use `floor` instead and the badge shows 0 during the last minute.
- `chrome.alarms.create('rr-tick', { when: now + 60000, periodInMinutes: 1 })` (popup.js) — remove it and the badge freezes at the starting number.

**Professor might ask:** *How does the popup show seconds if the background only ticks once a minute?*
The popup has its own 1-second timer while it's open, and works out the time left from the saved `endsAt`. Timers are fine in the popup; only the background sleeps.

---

## 4. Park button (`content.js` → `addParkButton`, `onParkClick`, `parkArticle`)

**What it does:** Adds the 🅿 Park button. One click saves the article to the running lap's car park; with no lap running it asks which car park. It refuses duplicates and offers an optional valet note.

**Key lines:**
- `const taken = articles.find((a) => a.url === info.url || (info.doi && a.doi === info.doi));` — remove it and the same article can be parked twice.
- `spot: articles.filter((a) => a.carPark === carPark).length + 1` — the spot number is "how many are already in this car park, plus one."
- `lapId` saved on each article — without it the lap recap can't tell which articles came from this lap.

**Professor might ask:** *What if the page has no hidden article info?*
`readArticleInfo` falls back: `citation_title` → `dc.title` → `og:title` → the page's `<title>` → the URL. Source falls back to the website's address.

---

## 5. Pit stop and recap (`content.js` → `checkPitStop`, `driveCar`, `showPitStop`, `endBreak`)

**What it does:** When `pitStop` appears in storage, every research tab drives the car across and covers the page with PIT STOP, a 5-minute countdown and the lap recap. Ending early takes two clicks.

**Key lines:**
- `chrome.storage.onChanged.addListener(... if (changes.pitStop) checkPitStop())` — remove it and the pit stop only shows when she reloads the page.
- `pitStop.breakEndsAt = Date.now() + BREAK_MINUTES * 60000` — the break starts the first time a page shows it, so it isn't used up while she's on another site.
- `await chrome.storage.local.set({ pitStop: null })` in `endBreak` — this ends the break in every tab at once and clears the PIT badge.

**Professor might ask:** *Can a website's CSS break the pit stop screen?*
Every rule in `content.css` starts with `all: initial`, which wipes any styles the site would pass down, and every id/class starts with `rr-` so ours never clash with theirs. Each piece uses `position: fixed` and the highest `z-index`, so it sits on top without moving the page.

---

## 6. Timer ends on another site (`background.js` → `endLap`, `popup.js` → `checkActiveTab`)

**What it does:** If the tab she's on doesn't answer the `rr-ping` message, it's not a research site, so Chrome shows a notification and the badge shows PIT. When she clicks the icon, the popup injects the car and pit stop into that tab.

**Key lines:**
- `chrome.tabs.sendMessage(tab.id, { type: 'rr-ping' })` — if nobody answers, it throws, so we know the content script isn't there.
- `chrome.scripting.executeScript({ ..., files: ['content.js'] })` — this only works because she clicked the icon (`activeTab`). Without that click Chrome blocks it.
- `window.rrNoParkButton = true` — stops the Park button appearing on sites not in the list.

**Professor might ask:** *Why can't the car drive on YouTube by itself?*
The extension only has permission for the research sites. `activeTab` gives temporary permission for one tab, and only after she clicks the icon.

---

## 7. Car Parks tab (`popup.js` → `renderCarParks`)

**What it does:** Shows a neon sign for each car park. Pick one to see its parking tickets (spot, title, source, date, note). Click a ticket to reopen the article.

**Key lines:**
- `state.articles.filter((a) => a.carPark === selectedPark)` — which tickets show.
- `chrome.tabs.create({ url: a.url })` — opens the article again.
- `makeEl(..., a.title)` uses `textContent` — if it used `innerHTML`, a page title containing code could run inside the popup.

**Professor might ask:** *Why `textContent` and not `innerHTML`?*
Titles come from websites. `textContent` always shows them as plain text; `innerHTML` would treat `<script>`-like text as real HTML.

---

## 8. Stats tab (`popup.js` → `startOfWeek`, `renderStats`)

**What it does:** Counts this week's finished laps, focus minutes and parked articles for each car park, and draws a neon bar per car park. Nothing is deleted on Monday; it just only counts things after Monday midnight.

**Key lines:**
- `const daysSinceMonday = (d.getDay() + 6) % 7;` — `getDay()` gives Sunday = 0, so this shifts it so Monday = 0. Without `+ 6) % 7`, the week would start on Sunday.
- `state.laps.filter((l) => l.endedAt >= weekStart)` — only this week's laps count.
- `bar.style.width = (r.minutes / mostMinutes * 100) + '%'` — the car park with the most minutes gets a full bar, the rest are a share of it.

**Professor might ask:** *How do the stats "reset" on Monday?*
They're worked out fresh every time from the saved dates. On Monday, `startOfWeek()` moves forward, so last week's laps just stop matching the filter.

---

## 9. Project page (`index.html`)

**What it does:** The public web page for the project, deployed on GitHub Pages. It says what the extension does and repeats the install steps. It is not part of the extension: `manifest.json` never loads it.

**Key lines:**
- `<a href="https://github.com/Rania-305/Research-Race">` — the link to the repo that step 1 sends people to. If the repo is renamed, this link must change too, or the install steps start at a dead link.
- `<svg class="logo-car" ...>`: the same race car drawing as the popup, pasted inline, so the page doesn't need an image file. Delete it and the header shows only the title.
- `src: url("fonts/SairaCondensed-ExtraBold.ttf")` in `@font-face`: the page loads the same fonts as the popup from the repo, so nothing comes from a CDN. Move the `fonts` folder and the page quietly falls back to a plain system font.
- `.steps li::before { content: counter(step); }`: draws the big teal step numbers. Remove it and the install steps lose their numbers, because `list-style: none` hides the normal ones.

**Professor might ask:** *Does Chrome use `index.html`?*
No. Chrome only loads the files `manifest.json` names (`popup.html`, `background.js`, `content.js`, `content.css`, the icons). `index.html` is just the page GitHub Pages shows at the live link.

---

## 10. Pause and stop a lap (`popup.js` → `togglePause`, `stopLap`)

**What it does:** While a lap is running, **Pause** freezes the countdown and **Resume** carries on from the same time left. **Stop lap** ends the lap early with no pit stop. A stopped lap isn't counted in Stats, but any articles she parked during it stay in their car park.

**Key lines:**
- `pausedLeft: Math.max(0, lap.endsAt - now)` — saves how much time was left at the moment she paused. Without it, Resume wouldn't know where to start from.
- `endsAt: now + pausedLeft` (on Resume) — moves the end time forward by however long she was paused. If it kept the old `endsAt`, the paused time would still be counted and the lap would end early (or instantly).
- `chrome.alarms.clear('rr-lap-end')` — cancels the alarm that ends the lap. Remove it and the pit stop still starts at the old time, even while paused or after Stop.

**Professor might ask:** *Why not just stop the countdown in the popup?*
The popup's countdown is only a display; it closes when the popup closes. The real timer is the Chrome alarm plus the saved `endsAt`, so pausing has to cancel the alarm and save the time left, and resuming makes a new alarm.

---

## 11. Car and tire tracks (`content.js` → `CAR_SVG`, `driveCar`; `content.css` → `#rr-car`, `#rr-tracks`)

**What it does:** The race car is drawn from above. As it drives across the page it leaves two dark tire tracks behind its rear wheels, and the tracks fade out before the pit stop screen opens. The same drawing is the small car that slides in when she parks an article.

**Key lines:**
- `width: calc(100vw + 220px)` on `#rr-tracks`: the track strip is exactly as long as the car's trip (`translateX(-220px)` to `100vw`). Change one number without the other and the tracks run ahead of the car or lag behind it.
- `rr-tracks-draw 2.2s ease-in` uses the same length and easing as `rr-drive 2.2s ease-in`. Change either one alone and the tracks stop lining up with the wheels.
- `if (event.animationName !== 'rr-tracks-fade') return;`: the strip fires `animationend` twice, once when the drawing finishes and once when the fade finishes. Remove this line and the pit stop opens before the tracks have faded.

**Professor might ask:** *How do the tracks "appear" behind the car if nothing is drawn frame by frame?*
The whole strip of tread marks exists from the start, but `clip-path: inset(0 100% 0 0)` hides all of it. The animation shrinks that hidden part to `0`, uncovering the strip from left to right at the same speed the car moves.

---

## 12. Popup look and ‹ › pickers (`popup.html`, `popup.css`, `popup.js` → `stepCarPark`, `stepMinutes`)

**What it does:** The popup uses flat colors with hard black shadows instead of glows, Saira Condensed for headings and Inter for text (both saved in `fonts/`, no CDN). The car park and lap length are picked with ‹ › arrows, and the lap's progress bar is drawn as two tire tracks that fill in pink.

**Key lines:**
- `chosenPark = parks[(i + direction + parks.length) % parks.length];`: the `% parks.length` wraps around, so › on the last car park goes back to the first. Without `+ parks.length`, ‹ on the first car park would give index -1 and show nothing.
- `Math.min(120, Math.max(1, next))` in `stepMinutes`: keeps the arrows inside 1–120. Remove it and the arrows could make 0 or 125, which `startLap` would then reject.
- `src: url("fonts/SairaCondensed-ExtraBold.ttf")` in `@font-face`: the font loads from inside the extension. If the file is moved, Chrome silently falls back to a plain system font.

**Professor might ask:** *Can she still type a bad number of minutes?*
Yes, the number in the middle of ‹ 30 MIN › is still a text box she can type in. `startLap` still checks it is a whole number from 1 to 120, and turns it red with "Pick 1–120 minutes." if not.
