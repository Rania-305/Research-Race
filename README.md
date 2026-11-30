# Research-Race

A Chrome extension for researching in laps: start a lap for a car park (project), park articles as you go, then take a pit stop with a lap recap.

## Load it in Chrome

1. Go to `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and pick this folder.
3. Pin Research Race to the toolbar.

## Where it runs

The Park button and pit stop only run on these addresses (the `matches` list in `manifest.json`):

| Site | Address |
|---|---|
| EBSCO | `*://*.ebscohost.com/*` |
| ProQuest | `*://*.proquest.com/*` |
| JSTOR | `*://*.jstor.org/*` |
| ScienceDirect | `*://*.sciencedirect.com/*` |
| Sage | `*://*.sagepub.com/*` |
| Wiley | `*://*.wiley.com/*` |
| Springer | `*://*.springer.com/*` |
| Taylor & Francis | `*://*.tandfonline.com/*` |
| Emerald | `*://*.emerald.com/*` |
| Factiva | `*://*.factiva.com/*` |
| Old Babson library links | `*://*.ezproxy.babson.edu/*` |
| WSJ | `*://*.wsj.com/*` |
| The Economist | `*://*.economist.com/*` |
| NYT | `*://*.nytimes.com/*` |
| Financial Times | `*://*.ft.com/*` |
| Bloomberg | `*://*.bloomberg.com/*` |
| HBR | `*://*.hbr.org/*` |
| Google Scholar | `*://scholar.google.com/*` |
| SSRN | `*://*.ssrn.com/*` |
| arXiv | `*://*.arxiv.org/*` |
| PubMed | `*://pubmed.ncbi.nlm.nih.gov/*` |
