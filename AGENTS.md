## Guidelines for Agents

## The golden rule

**Use the simplest code that works, and add nothing I did not ask for.** If something seems missing from my request, ask me instead of adding it.

## What we're building

Research Race is a Chrome extension for my friend Kashaf. She researches in **laps**:

1. She starts a lap for one car park (project), for example "30 min for STR."
2. She parks articles with the **🅿 Park** button on the page. They go into that lap's car park.
3. When time's up, a race car drives across the page and a **pit stop** break screen shows a **lap recap**.
4. The popup has three tabs: **Timer**, **Car Parks** and **Stats** (this week's laps, minutes and articles per car park, reset every Monday).

`PROPOSAL.md` describes every feature and every state. If my request and `PROPOSAL.md` disagree, ask me which one is right.

## Chrome extension rules

- **Manifest V3 only.** `manifest.json` sits in the repo root with `"manifest_version": 3`. No Manifest V2 code (`browser_action`, `background.page`, `"persistent"`).
- **Sites:** `matches` must list only the research sites in `PROPOSAL.md`. Never use `<all_urls>`, and never add a site without asking me.
- **Permissions:** only `storage`, `alarms`, `notifications`, `activeTab` and `scripting`. Add `contextMenus` only if I ask for right-click parking. `host_permissions` gets an entry only for Crossref, or my Vercel function, once I decide to build those. Ask before adding anything else.
- **Timer:** use `chrome.alarms` plus the lap's end time saved in `chrome.storage.local`. Never use `setTimeout` or `setInterval` in the background script for the lap timer, because Chrome puts it to sleep. The popup works out the countdown from the saved end time.
- **Unlisted sites:** when a lap ends on a site that isn't in `matches`, show a notification and a **PIT** badge. The car drives only when Kashaf opens the popup, using `activeTab` and `chrome.scripting`.
- **Storage:** everything lives in `chrome.storage.local`. Each parked article records its car park, its lap, and the date it was saved, so the recap and the weekly stats can be worked out from it.

## Code rules

- **Plain HTML, CSS and JavaScript.** No React, no Tailwind, no frameworks, no build step.
- **Nothing from a CDN.** Scripts, fonts and images all live in the repo.
- **Every `fetch`** goes inside `try/catch` and checks `response.ok`.
- **No API key anywhere in the repo.** If I add DeepSeek, it goes through `api/` on Vercel, and the key lives only in Vercel's settings.
- **Text from pages, Crossref or the model** is shown with `textContent`, never `innerHTML`.
- **Keep the page's styles out.** Everything the content script adds to a page (the car, the pit stop screen, the Park button) uses class and id names that start with `rr-`, sits on top with `position: fixed` and a high `z-index`, and must not break the site's own layout.
- **Original visuals only.** No logos, art, fonts or cars from any real game. Colors: Midnight `#0D0A1F`, Neon Purple `#9B5CFF`, Hot Pink `#FF2E88`, Teal `#00E5D4`, White `#FFFFFF`.

## How to work with me

- **Step 1: one big first build.** Build the whole core extension in one go, following `PROPOSAL.md`: lap timer, Park button, pit stop with recap, Car Parks tab and Stats tab. Don't build the extras (right-click parking, Crossref, DeepSeek) unless I ask. When you're done, stop so I can load it and test it.
- **Step 2: then one piece at a time.** After the first build, every change is small and covers one thing: one bug, one state or one feature. Stop after each one so I can test it and commit it. Don't fix other things on the way. Tell me about them instead.
- **Tell me what changed.** After the first build, list every file and what it does. After each later change, list the files you changed and why, in a few lines.
- **Say how to test it.** After the first build, give me a checklist that follows the tests in `PROPOSAL.md`. After each later change, tell me exactly what to click and what I should see. Never tell me something works unless you've said how I can check it.
- **Never touch git.** I make every commit myself. Don't run `git add`, `git commit` or `git push`, and don't suggest committing on my behalf.
- **Don't edit `PROPOSAL.md`.** It's in my words. If you think it should change, tell me and I'll change it.

## Help me explain the code

At the showcase my professor can point at any line and ask what happens if it changes. So:

- **Comments:** put a one-line, plain-English comment above every main function saying what it does.
- **Key lines:** after each piece, name the 2–3 lines that do the main work and say what would break if each one changed.
- **Cheat sheet:** keep a file called `NOTES.md` up to date as we build. For each piece, add:
  - what it does, in one or two sentences
  - the key lines and what happens if they change
  - one question my professor might ask about it, with a short answer