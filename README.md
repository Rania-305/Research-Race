# Research Race

**I wish my browser would make me take a real break, and save the good articles I find, when I am on library databases and news sites doing research.**

Research Race is a Chrome extension for my friend **Kashaf Iftikhar**, who researches for her STR and MAC classes. She researches for hours without a break, finds good articles and later can't find them or remember which class they were for, and has no sense of how much research she's actually done.

**Live page:** [TODO: paste your GitHub Pages link here]

## What it does

Research Race turns research into laps:

1. **Start a lap** in the popup: pick a car park (project), like "STR", and a time (20, 30 or 45 minutes, or your own number). The icon shows the minutes left.
2. **Park articles** with the **Park** button on the page. One click saves the article to that lap's car park. With no lap running, it asks which car park.
3. **Pit stop:** when time's up, a race car drives across the page and a break screen covers it, with a 5-minute countdown and a recap of the lap: how long she worked and what she parked.
4. **Car Parks tab:** every saved article, grouped by car park. Click one to open it again.
5. **Stats tab:** this week's laps, focus minutes and articles per car park. Resets every Monday.

## Install it

1. On this repo's page, click **Code**, then **Download ZIP**.
2. Unzip the file.
3. Open `chrome://extensions` in Chrome.
4. Turn on **Developer mode** (top right).
5. Click **Load unpacked** and pick the folder that holds `manifest.json`.
6. Pin Research Race to the toolbar.

## Where it runs, and why

The extension's code can read everything on the pages it runs on, so the Park button and pit stop run only on research sites (the `matches` list in `manifest.json`):

| Type of site | Site | Address | Why |
|---|---|---|---|
| Babson library databases | EBSCO | `*://*.ebscohost.com/*` | Horn Library's main databases. Articles from the library open on these sites |
| | ProQuest | `*://*.proquest.com/*` | |
| | JSTOR | `*://*.jstor.org/*` | |
| | ScienceDirect | `*://*.sciencedirect.com/*` | |
| | Sage | `*://*.sagepub.com/*` | |
| | Wiley | `*://*.wiley.com/*` | |
| | Springer | `*://*.springer.com/*` | |
| | Taylor & Francis | `*://*.tandfonline.com/*` | |
| | Emerald | `*://*.emerald.com/*` | |
| | Factiva | `*://*.factiva.com/*` | |
| Old Babson library links | Babson EZproxy | `*://*.ezproxy.babson.edu/*` | Some older library links still use this address |
| News and business | WSJ | `*://*.wsj.com/*` | Kashaf's business classes use these |
| | The Economist | `*://*.economist.com/*` | |
| | NYT | `*://*.nytimes.com/*` | |
| | Financial Times | `*://*.ft.com/*` | |
| | Bloomberg | `*://*.bloomberg.com/*` | |
| | HBR | `*://*.hbr.org/*` | |
| Free research sites | Google Scholar | `*://scholar.google.com/*` | Free places to find papers |
| | SSRN | `*://*.ssrn.com/*` | |
| | arXiv | `*://*.arxiv.org/*` | |
| | PubMed | `*://pubmed.ncbi.nlm.nih.gov/*` | |

**On any other site**, nothing is added to the page. If a lap ends there, she gets a Chrome notification and a **PIT** badge on the icon, and the car drives across that page only when she clicks the icon.

## Permissions, and why

| Permission | Why it needs it |
|---|---|
| `storage` | Saves car parks, parked articles, laps and the running lap's end time in `chrome.storage.local`, so nothing is lost when the popup closes |
| `alarms` | Ends the lap on time and updates the minutes on the icon. Chrome puts the background script to sleep, but an alarm wakes it up |
| `notifications` | Shows "Pit stop! Time for a break." when a lap ends on a site that isn't in the list above |
| `activeTab` | When she clicks the icon on a site that isn't in the list, gives the extension permission for that one tab only, so the car can drive there |
| `scripting` | Puts the car and pit stop screen into that tab, using the permission `activeTab` just gave |

There are no `host_permissions`. The extension doesn't call any outside service.

## Tests


| State | What I did | What I should see | What happened |
|---|---|---|---|
| Empty | Installed it fresh and opened the popup on JSTOR. Checked all three tabs and the page | Timer: "Make your first car park," START YOUR ENGINE greyed out. Car Parks: "No cars parked yet." Stats: "No laps yet this week." Park button on the page | Passed: I saw what the "What I should see" column describes |
| Lap running | Started a 1-minute lap for STR and closed the popup | The icon keeps counting down | Passed: I saw what the "What I should see" column describes |
| Parking with the page button | During the lap, clicked 🅿 on a ScienceDirect article | A small car slides in, the button says "Parked in STR," and the article shows up in STR with the right title | Passed: I saw what the "What I should see" column describes |
| Parking with no lap running | With no lap running, clicked 🅿 and chose MAC | A short list of car parks opens, and the article shows up in MAC | Passed: I saw what the "What I should see" column describes |
| Pit stop with lap recap | Let the 1-minute lap run out on a JSTOR article | The car drives across, then PIT STOP with 5:00 and "Lap done: 1 min, 1 article parked in STR," with its title | Passed: I saw what the "What I should see" column describes |
| Ending a break early | Clicked End break early once, then Yes, skip | After one click the break stays. After Yes, skip the page comes back | Passed: I saw what the "What I should see" column describes |
| Weekly stats | Ran 2 laps for STR and 1 for MAC | Stats shows 3 laps, the right minutes and the right article counts | Passed: I saw what the "What I should see" column describes |
| Timer ends on another site | Let the timer end on example.com, then clicked the icon | A notification and a PIT badge. The car drives and the recap shows | Passed: I saw what the "What I should see" column describes |
| A page where it can't run | Opened the popup on chrome://extensions | No Park button. Timer and stats still work, saving says "Can't park here" | Passed: I saw what the "What I should see" column describes |
| Invalid input | Tried blank, 0 and 121 minutes; a blank and a repeated car park name; starting with no car park; parking the same article twice | "Pick 1–120 minutes." A hint for the car park name. "Pick a car park first." "Spot's taken: already in STR, spot 3" | Passed: I saw what the "What I should see" column describes |

Crossref and DeepSeek were "if I have time" features in `PROPOSAL.md` and weren't built, so their tests don't apply.

## User test

**Who tried it:** Kashaf Iftikhar, on 11/29/26

**What she tried:**
- Kashaf tried to use the tool as intended. She started a 20 minute "lap" with the browser extension and went throug some infor

**Where she got stuck:**
- She got stuck with trying to remove articles from the car parks and also with removing car parks themselves. She also got stuck with not being able to add links to articles that were not included in the content.js.

**What I changed:**
- I changed the features so that she could remove articles and car parks as she wished. I also added a section within the extension to manually add links to articles not included in content.js

**Commit:** [UI Cleanup](https://github.com/Rania-305/Research-Race/commit/bb677b0)

## AI output I didn't accept as-is

**What the AI gave me:** The initial UI/UX of the browser extension was completely unaccepatble and done in poor taste. This was something I revised by using Claude to generate image references.

**What I changed:** I made the UX a little more intuitive by adding arrows to adjust the time and asked the agents to match the UI more the references.

**How I knew it needed changing:** I knew it needed changing because it looked like AI slop and was not presentable. On top of that, the extension was not very user friendly

**Commit:** [TODO: commit message](TODO: paste the link to the commit on GitHub)
