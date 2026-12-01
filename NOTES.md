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
- `spot: Math.max(0, ...articles.filter(...).map((a) => a.spot)) + 1` — the spot number is "the highest spot in this car park, plus one." (It used to be "how many, plus one," but once articles can be removed that could give two articles the same spot.)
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

**What it does:** The race car is drawn from the side. As it drives across the page it leaves a dark skid line on the ground behind its rear wheel, and the line fades out before the pit stop screen opens. The same drawing is the small car that slides in when she parks an article.

**Key lines:**
- `width: calc(100vw + 920px)` on `#rr-tracks`: the track strip is exactly as long as the car's trip (`translateX(-920px)` to `100vw`). The car is 900px wide, so it starts fully off-screen. Change one number without the other and the tracks run ahead of the car or lag behind it.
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

---

## 13. Remove articles and car parks (`popup.js` → `removeArticle`, `removeCarPark`)

**What it does:** Added after Kashaf's test. Each parking ticket has a **×** that removes that article. Under the tickets, **Remove STR** deletes the car park and all its articles. The first click asks "Sure? Remove STR and its 4 articles", and the second click deletes. You can't remove the car park a lap is running for.

**Key lines:**
- `articles: state.articles.filter((a) => a.id !== articleId)` — keeps every article except the one clicked. Change `!==` to `===` and it would keep *only* that article and delete the rest.
- `if (!button.dataset.armed) { ... return; }` — the first click only changes the button's text and remembers it with `data-armed`. Remove this and one click deletes a whole car park.
- `if (state.currentLap && state.currentLap.carPark === name)` — without this, she could delete STR mid-lap, and the Park button would keep saving into a car park that no longer exists.

**Professor might ask:** *What happens to a removed car park's laps in Stats?*
The laps stay saved, so they still count toward the week's total laps and minutes at the top. The car park just no longer gets its own bar, because the bars are made from the `carParks` list.

---

## 14. Park a link by hand (`popup.js` → `addManualArticle`)

**What it does:** Also added after Kashaf's test. In the Car Parks tab she can paste a link (plus an optional title and valet note) from a site that isn't in `matches`, and it's saved as a parking ticket in the car park she's looking at. If a lap is running for that car park, it counts in that lap's recap.

**Key lines:**
- `link = new URL(urlBox.value.trim())` inside `try/catch` — `new URL` throws on anything that isn't a real link, so the catch is what turns "hello" into the red "Paste a full link…" hint.
- `const url = link.origin + link.pathname + link.search` — the same format `content.js` saves, so the "Spot's taken" check catches an article whether it was parked with the button or by hand.
- `lapId: lap && lap.carPark === carPark ? lap.id : null` — it only joins the running lap if the lap is for this car park. Without the car park check, a MAC link could show up in an STR lap recap.

**Professor might ask:** *Why not just add more sites to `matches` instead?*
Every site in `matches` lets the content script read that whole site. Pasting a link saves the article without giving the extension access to a new site, and it doesn't need a new permission.

---

## 15. Racing-poster look and new icon (`popup.css`, `popup.html` header car, `icons/`)

**What it does:** Restyled after the popup looked "too AI." It's styled like a retro racing poster now: a purple-to-pink header band with speed lines and teal/pink racing stripes under it, slanted tabs and buttons, italic headings, and a countdown with pink and purple "motion" copies behind it. The toolbar icon is a white race car with a pink stripe driving up a purple-to-pink track. Colors are still only the five from `AGENTS.md`.

**Key lines:**
- `transform: skewX(-12deg)` on `.tab` (and `-10deg` on buttons and signs): this slants the whole box *and* its text, which is what gives the "moving fast" look. Remove it and everything goes back to plain rectangles. On `.start-btn:active` the skew has to be repeated (`skewX(-10deg) translate(3px, 3px)`), because a new `transform` replaces the old one. Without it the button would snap straight when clicked.
- `.setting::before, .ticket::before, .stat-row::before { ... transform: skewX(-10deg); }`: the slanted color stripe on the left of each row is a separate 5px bar drawn by CSS, not an image. It needs `position: relative` on the row. Without that, every stripe would stick to the side of the whole popup instead of its own row.
- `text-shadow: -5px 4px 0 #FF2E88, -10px 8px 0 #9B5CFF` on `.countdown`: two hard copies of the numbers shifted left and down, like a speed blur. Positive numbers would push the trail to the right, so it would look like the timer is moving backwards.

**Professor might ask:** *Why does the header car look different from the car that drives across the page?*
Only its colors changed. It's the same drawing, but on a pink band a pink car disappears, so in `popup.html` the body is white with a pink stripe, matching the new icon. The car on the page (in `content.js`) wasn't changed.

---

## 16. Pit stop screen restyle (`content.css` → `#rr-pit` section)

**What it does:** The pit stop screen now matches the popup: teal and pink racing stripes along the top, purple speed lines, "PIT STOP" on a slanted purple-to-pink board, a big italic countdown with a pink and purple trail, articles as rows with a slanted pink stripe, and a slanted outline button. Only CSS changed; `content.js` builds the same elements as before.

**Key lines:**
- `font: italic 64px Impact, "Arial Narrow", sans-serif`: the popup's Saira Condensed lives inside the extension, and other websites can't load extension files unless `manifest.json` lists them as `web_accessible_resources`. So the pit stop uses Impact, which is already on the computer. Point it at "Saira Condensed" and the site would quietly fall back to a plain font.
- `all: initial;` at the start of every rule, including `.rr-item::before`: it wipes out anything the website's own CSS sets on `h1`, `li` or `button`. Remove it and, for example, a site that styles every `li::before` as a bullet could draw its bullets on top of our stripe.
- `border-top: 8px solid #00E5D4; box-shadow: inset 0 8px 0 #FF2E88;`: the inset shadow is drawn *inside* the border, so you get teal on top and pink just under it. Remove `inset` and the pink stripe would be drawn outside the screen, where nobody sees it.

**Professor might ask:** *Why not just copy `popup.css` into the page?*
`popup.css` styles plain names like `.tab` and `h1`, which would also change the website's own tabs and headings. Everything on the page has to start with `rr-` and sit inside `#rr-pit`, so our styles can't leak into the site.

---

## 17. Pit stop length (`popup.html` → `#break-minutes`, `popup.js` → `stepBreak`, `startLap`; `content.js` → `checkPitStop`)

**What it does:** Under "Lap length" there's now a "Pit stop length" picker (1–30 minutes, starts at 5). When she starts a lap, her choice is saved as `lastBreakMinutes`, and the pit stop screen counts down that many minutes instead of a fixed 5.

**Key lines:**
- `lastBreakMinutes: breakMinutes` in the `chrome.storage.local.set` inside `startLap`: this is the only place the choice gets saved. Remove it and the picker would show but every break would stay at the default 5 minutes.
- `pitStop.breakEndsAt = Date.now() + lastBreakMinutes * 60000;` in `checkPitStop`: turns the minutes into an end time. Drop the `* 60000` and the break would last a few milliseconds, so the screen would vanish as soon as it appeared.
- `chrome.storage.local.get({ pitStop: null, lastBreakMinutes: 5 })`: passing an object gives defaults. Pass just a list of names instead and someone who never touched the picker would get `undefined`, so the end time would be `NaN` and the countdown would break.

**Professor might ask:** *If she changes the pit stop length while a lap is running, does that lap's break change?*
She can't: the setup (with both pickers) is hidden while a lap runs. The value is saved only when she presses START, so the break always matches what she picked for that lap.

---

## 18. Pit stop mini-game: Dodge the cones (`content.js` → `openGame`, `startGame`, `endGame`, `stopGame`, `drawRoad`, `drawCone`, `drawTopCar`; `content.css` → mini-game section)

**What it does:** Under the lap recap there's a **Play a mini-game** button. It opens a small neon road with 3 lanes: pink cones fall down, and she uses ← → to move the car between lanes. Each cone that gets past is a point, and the cones speed up as the score rises. Hitting a cone ends the round, saves a new best score as `bestDodge` in `chrome.storage.local`, and shows **Play again**. The break countdown keeps running the whole time, and the game stops when the break ends.

**Key lines:**
- `const crashed = cones.some((c) => c.lane === lane && c.y + 28 > carY && c.y < carY + 44);`: this is the crash check. A cone hits the car only if it's in the same lane and the two boxes overlap top-to-bottom (28 is the cone's height, 44 the car's). Drop `c.lane === lane` and she'd crash into cones in every lane, so she could never dodge.
- `gameFrame = requestAnimationFrame(tick);`: runs `tick` again before the next screen refresh, about 60 times a second. That's the game loop. Remove it at the end of `tick` and the game draws one frame and freezes. (It's in the content script, not the background, so the rule against timers in the background doesn't apply. Chrome also pauses it when the tab is hidden.)
- `stopGame();` in `hidePitStop`: when the break ends or she skips it, this cancels the loop and removes the arrow-key listener. Without it the arrow keys would stop scrolling the article after the break, because `preventDefault` would still be swallowing them.

**Professor might ask:** *Why are the speed and score based on frames instead of seconds?*
It keeps the code simple: each frame moves every cone `speed` pixels. On a 120 Hz screen the game runs twice as fast as on a 60 Hz one. To fix that, each move would be multiplied by the time since the last frame.

---

## 18. Car drives on open tabs after a reload (`background.js` → `onInstalled`; `content.js` → `addParkButton`)

**What it does:** When the extension is reloaded or updated, Chrome cuts off the `content.js` already running in open tabs, so those tabs stopped noticing when a lap ended. The car only drove after clicking the icon. Now the background script puts a fresh `content.js` into every open research tab right after a reload, so the car drives on its own again.

**Key lines:**
- `chrome.runtime.onInstalled.addListener(...)`: runs once each time the extension is installed, reloaded or updated, which is exactly when the old scripts get cut off. Use `onStartup` instead and it would only run when Chrome opens, when every tab already gets a fresh script anyway.
- `chrome.tabs.query({ url: matches })` with `matches` from `chrome.runtime.getManifest()`: finds only the open tabs on our research sites, using the same list as `manifest.json`, so there's one list to keep up to date. Drop the `url` filter and it would try every tab, including sites we aren't allowed to change.
- `if (oldButton) oldButton.remove();` in `addParkButton`: the cut-off script's Park button stays on the page but no longer works. Without this line the tab would show two Park buttons, and one of them would do nothing.

**Professor might ask:** *Why is the extension allowed to put scripts into those tabs without her clicking the icon?*
Sites listed in `content_scripts.matches` already give the extension access to those pages. `activeTab` is only needed for sites that *aren't* in the list, which is why those still need her to click the icon.

---

## 19. Number of laps, like a pomodoro (`popup.html` → `#lap-count`, `popup.js` → `stepLapCount`, `startLap`, `renderTimer`; `background.js` → `endLap`, `onChanged`, `startNextLap`)

**What it does:** Under "Pit stop length" there's a "Number of laps" picker (1–10, starts at 1). If she picks 4, she gets lap → pit stop → lap → pit stop and so on, 4 laps in total. Each new lap starts on its own when the break before it ends, whether the countdown finishes or she skips with "Yes, skip". The popup shows "Lap 2 of 4 for STR". "Stop lap" ends the whole race.

**Key lines:**
- `const nextLap = lapOfRace < raceLaps ? { ... lapOfRace: lapOfRace + 1, raceLaps } : null;` in `endLap`: when a lap ends, the pit stop saves the next lap if the race isn't over. Change `<` to `<=` and she'd always get one extra lap. On the last lap `nextLap` is `null`, so nothing starts after the final break.
- `if (pit && pit.oldValue && pit.oldValue.nextLap && !pit.newValue)` in the background's `onChanged`: this means "the pit stop just went away, and it had a next lap waiting". Every way of ending a break sets `pitStop` to `null`, so this one check catches all of them. Drop `!pit.newValue` and the next lap would start the moment the pit stop *began*, so she'd never get a break.
- `if (!currentLap) await startNextLap(...)`: if she started a new lap by hand during the break, the popup already saved a `currentLap`, so the race's next lap is skipped and doesn't overwrite hers.

**Professor might ask:** *Why does the background script start the next lap, not the pit stop screen on the page?*
The break can end in several tabs at the same time, or the page might be closed. The background script hears every storage change once, and it's the only place that's allowed to own the lap alarms, so the next lap starts exactly once.

---

## 20. Fix: "Identifier 'pitShowing' has already been declared" (`content.js` → top of the file)

**What it does:** After a reload, the background script puts `content.js` into tabs that still have the old copy in them. Both copies run in the same place, so the second copy's `let pitShowing` clashed with the first one's and the new script crashed before it did anything. The top-level variables are now `var`, which can be declared again without an error.

**Key lines:**
- `var pitShowing = false;` (and `breakTimer`, `gameFrame`, `gameKeys`, `CAR_SVG`): change any of these back to `let` or `const` and the error comes back after every extension reload, so the car stops driving on its own in tabs that were already open.

**Professor might ask:** *Why didn't the functions cause the same error?*
`function` declarations, like `var`, are allowed to be declared again. Only `let`, `const` and `class` refuse to be declared twice in the same scope.
