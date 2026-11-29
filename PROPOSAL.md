## What I am building

**I wish my browser would make me take a real break, and save the good articles I find, when I am on library databases and news sites doing research.**

Research Race turns research into laps:

1. **Start a lap for a project.** For example, "30 minutes for STR."
2. **Park articles as you go.** Every article saved during the lap goes into that project's car park.
3. **Pit stop.** When time's up, a race car drives across the page and a break screen covers it. The break screen shows a recap of the lap: how long she worked and what she found.

## Who it is for

**Kashaf Iftikhar**, my friend, who is researching for her STR and MAC classes.

Her problems:

- She researches for hours without a break and burns out.
- She finds good articles, keeps going, and later can't find them or remember which class they were for.
- She has no sense of how much research she's actually done.

## Where it runs

The extension only works on research sites. The code can see everything on the pages it runs on, so I'm keeping the list short and limited to research sites. **Before I build, I'll ask Kashaf which of these she actually uses for STR and MAC, and cut the rest.**

| Type of site | Sites | Why |
|---|---|---|
| Babson library databases | EBSCO, ProQuest, JSTOR, ScienceDirect, Sage, Wiley, Springer, Taylor & Francis, Emerald, Factiva | Horn Library's main databases. Articles from the library open on these sites |
| Old Babson library links | `*.ezproxy.babson.edu` | Some older library links still use this address |
| News and business | WSJ, The Economist, NYT, Financial Times, Bloomberg, HBR | Kashaf's business classes use these |
| Free research sites | Google Scholar, SSRN, arXiv, PubMed | Free places to find papers |

The exact addresses go in `manifest.json` and `README.md`.

**What if the timer ends on another site, like YouTube?** The extension isn't allowed to change that page by itself. So:

- A Chrome notification pops up: "Pit stop! Time for a break."
- The extension icon shows a **PIT** badge.
- When she clicks the icon, the car drives across whatever page she's on.

**To be honest:** the break is a strong nudge, not a lock. The break screen only covers research sites, so she could still go to another site. The point is to interrupt the research binge, not to police her.

## What the user does

**Start a lap** (in the popup):

- Pick a car park, like "STR". If she doesn't have one yet, she makes one right there.
- Pick **20, 30 or 45 minutes**, or type her own number.
- Click **START YOUR ENGINE**.
- The extension remembers her last car park and time for next time.

**Park articles** (on the page):

- A small neon **🅿 Park** button sits in the corner of article pages.
- One click parks the article in the current lap's car park, and a small car slides into a parking spot.
- If no lap is running, the button opens a short list of her car parks to choose from.
- She can add an optional "valet note" about why the article is useful.

**Take the pit stop** (on the page):

- When time is up, the car drives across the screen.
- A **PIT STOP** screen covers the page with a 5-minute countdown and the **lap recap**: "Lap 3 done: 30 min, 4 articles parked in STR," with the titles listed.
- To end the break early she clicks **End break early**, then **Yes, skip**. Needing two clicks means she can't skip by accident.

**Look back** (in the popup):

- **Car Parks tab:** pick a car park and click an article to open it again.
- **Stats tab:** this week's laps, total focus minutes, and articles parked for each class.

## What it does with that

- **Timer:** saves when the lap will end, so it keeps running even after the popup closes. The icon shows how many minutes are left.
- **Saving:** reads the article's title, authors, date and DOI from the page. Most journal pages have this information hidden in their code. If it's missing, the extension uses the page title and link instead. Each article is saved with which lap and car park it came from.
- **What my code works out:**
  - The lap recap: minutes worked and the articles parked during that lap.
  - Weekly stats: laps finished, total focus minutes, and articles parked per car park. These reset every Monday.
  - Duplicates: if an article is already parked, it says where.
- **Crossref (if I have time):** a free service, no key needed, that looks up the journal and year using the article's DOI.
- **DeepSeek (only if I have time):** a **Pit Crew Debrief** button on the lap recap or in a car park. It reads the parked titles and notes, then says what they have in common and what to look into next. The class key stays on Vercel, never inside the extension.

## Features

1. **Laps**: a timer tied to a project (20, 30 or 45 minutes, or her own number), with the time left on the icon.
2. **Pit stop with lap recap**: the car drives across the page, then a break screen shows what she did that lap until the break is over.
3. **Park button on the page**: one click saves the article to the current lap's car park.
4. **Car parks**: one per class or project. Each article is saved as a parking ticket with a spot number, title, source, date and note.
5. **Weekly stats**: laps, focus minutes and articles per class this week.

**If I have time:** right-click any link to park it, Crossref details on each ticket, then the DeepSeek Pit Crew Debrief.

## How it looks

Miami at night with an 80s feel, kept sleek and modern. Everything is original: no logos, art or cars from any real game.

- **Colors:** Midnight `#0D0A1F` (background), Neon Purple `#9B5CFF`, Hot Pink `#FF2E88`, Teal `#00E5D4`, White `#FFFFFF`
- **Fonts:** a bold, narrow font for headings and a plain, easy-to-read font for everything else
- **Style:** dark see-through panels with thin glowing edges, an 80s grid fading into the horizon, palm tree shapes, and a sleek car I draw myself with teal headlights and a pink light trail
- **Park button:** a small glowing 🅿 in the bottom-right corner of the page, out of the way of the article
- **Car parks:** each one has a neon sign. Each saved article looks like a parking ticket in a painted spot
- **Stats:** simple neon bars for each class, like a race leaderboard

## Every state, and how I'll test it

| State | What she sees | How I test it |
|---|---|---|
| **Empty** (nothing done yet) | Timer tab: "Make your first car park," the time buttons, and START YOUR ENGINE (greyed out until she has a car park). Car Parks tab: an empty lot saying "No cars parked yet." Stats: "No laps yet this week." The Park button is on the page | Install it fresh and open the popup on JSTOR. Check all three tabs and the button on the page |
| **Lap running** | A big countdown, a road-shaped progress bar, and "Lap for STR." The icon shows the minutes left | Start a 1-minute lap for STR and close the popup. The icon keeps counting down |
| **Parking with the page button** | A small car slides in, and the button says "Parked in STR" | During the lap, click 🅿 on a ScienceDirect article. It shows up in STR with the right title |
| **Parking with no lap running** | The button opens a short list of car parks | With no lap running, click 🅿, choose MAC, and the article shows up in MAC |
| **Pit stop with lap recap** | The car drives across, then PIT STOP with a 5:00 countdown and "Lap done: 1 min, 1 article parked in STR," with its title | Let the 1-minute lap run out on a JSTOR article. The recap matches what I parked |
| **Ending a break early** | End break early, then "Are you sure?", then Yes, skip | Click once and the break stays. Click Yes, skip and the page comes back |
| **Weekly stats** | Laps, minutes, and articles for each class | After 2 laps for STR and 1 for MAC, Stats shows 3 laps, the right minutes, and the right article counts |
| **Timer ends on another site** | A notification and a PIT badge, and the car drives when she clicks the icon | Let the timer end on example.com, then click the icon. The car drives and the recap shows |
| **A page where it can't run** | No Park button on the page. In the popup the timer and stats still work, but saving says "Can't park here" | Open the popup on chrome://extensions |
| **Invalid input** | The bad box turns red with a short hint | Blank, 0 or more than 120 minutes shows "Pick 1–120 minutes." A blank or repeated car park name shows a hint. Starting a lap with no car park shows "Pick a car park first." Parking the same article twice shows "Spot's taken: already in STR, spot 3" |
| **Crossref loading or failing** (if built) | "Checking the registry…" while it loads. If it fails, the ticket keeps the page's own info and says "Couldn't reach Crossref" | Turn the internet off in DevTools (Network, then Offline) and park an article. It still saves |
| **DeepSeek loading, failing or long answer** (if built) | "Pit crew is reviewing…" while it loads. If it fails: "The pit crew is unavailable. The class key may be out of credit. Try again later." Long answers end with "…" | Turn the internet off and you get the error. Try a car park with 15 articles and the answer ends cleanly |

## What I do not know yet

- How to keep each website's styles from messing up the car, the break screen and the Park button
- Whether every database has the hidden article info. EBSCO and ProQuest might not
- How to make the car drive on a page from the popup
- How to count "this week" correctly so the stats reset on Monday
- Whether 5 minutes is the right break, or whether Kashaf will want to pick her own
- Whether I'll have time for the DeepSeek debrief before the deadline