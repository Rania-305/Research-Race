// content.js: runs on the research sites. Adds the Park button and shows the car and the pit stop.

const BREAK_MINUTES = 5;
let pitShowing = false; // true while the car or the pit stop screen is on this page
let breakTimer = null;  // the 1-second countdown on the pit stop screen

// Our own hand-drawn race car. It's fixed markup we wrote, never text from the page.
const CAR_SVG = `
<svg viewBox="0 0 240 70" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="rr-trail-gradient" x1="0" x2="1">
      <stop offset="0" stop-color="#FF2E88" stop-opacity="0"/>
      <stop offset="1" stop-color="#FF2E88" stop-opacity="0.9"/>
    </linearGradient>
  </defs>
  <rect x="0" y="38" width="95" height="6" fill="url(#rr-trail-gradient)"/>
  <path d="M90 52 L108 32 L150 22 L186 24 L216 36 L234 44 L234 52 Z" fill="#9B5CFF" stroke="#FF2E88" stroke-width="2"/>
  <path d="M118 34 L150 27 L172 28 L182 37 L118 39 Z" fill="#0D0A1F" stroke="#00E5D4" stroke-width="1.5"/>
  <circle cx="122" cy="52" r="10" fill="#0D0A1F" stroke="#00E5D4" stroke-width="3"/>
  <circle cx="204" cy="52" r="10" fill="#0D0A1F" stroke="#00E5D4" stroke-width="3"/>
  <rect x="226" y="41" width="8" height="4" fill="#00E5D4"/>
  <polygon points="234,41 240,36 240,52 234,45" fill="#00E5D4" opacity="0.5"/>
</svg>`;

// Makes an element with a class and plain text (textContent, so page text can't run as code).
function makeEl(tag, className, text) {
  const el = document.createElement(tag);
  el.className = className;
  if (text) el.textContent = text;
  return el;
}

// Reads the article's title, authors, date and DOI from the page's hidden meta tags.
function readArticleInfo() {
  const meta = (name) => {
    const el = document.querySelector(`meta[name="${name}" i], meta[property="${name}" i]`);
    return el && el.content ? el.content.trim() : '';
  };
  const authors = [...document.querySelectorAll('meta[name="citation_author" i]')]
    .map((m) => m.content.trim())
    .filter(Boolean);
  return {
    url: location.origin + location.pathname + location.search,
    title: meta('citation_title') || meta('dc.title') || meta('og:title') || document.title || location.href,
    authors: authors.join(', '),
    date: meta('citation_publication_date') || meta('citation_date') || meta('dc.date') || '',
    doi: meta('citation_doi'),
    source: meta('citation_journal_title') || meta('og:site_name') || location.hostname
  };
}

// Adds the 🅿 Park button to the bottom-right corner of the page.
function addParkButton() {
  const button = makeEl('button', '', '🅿 Park');
  button.id = 'rr-park-btn';
  button.addEventListener('click', onParkClick);
  document.body.appendChild(button);
}

// Opens the small panel above the Park button, emptied and ready for new content.
function openPanel() {
  let panel = document.getElementById('rr-panel');
  if (!panel) {
    panel = makeEl('div', '');
    panel.id = 'rr-panel';
    document.body.appendChild(panel);
  }
  panel.replaceChildren();
  const close = makeEl('button', 'rr-close', '×');
  close.addEventListener('click', () => panel.remove());
  panel.appendChild(close);
  return panel;
}

// Parks the page in the running lap's car park, or asks which car park if no lap is running.
async function onParkClick() {
  const { currentLap, carParks = [] } = await chrome.storage.local.get(['currentLap', 'carParks']);
  if (currentLap) {
    await parkArticle(currentLap.carPark, currentLap.id);
    return;
  }
  const panel = openPanel();
  if (carParks.length === 0) {
    panel.appendChild(makeEl('p', 'rr-text', 'Make a car park in the popup first.'));
    return;
  }
  panel.appendChild(makeEl('p', 'rr-text', 'Park in which car park?'));
  carParks.forEach((name) => {
    const choice = makeEl('button', 'rr-choice', name);
    choice.addEventListener('click', () => parkArticle(name, null));
    panel.appendChild(choice);
  });
}

// Saves this article as a parking ticket, unless it's already parked somewhere.
async function parkArticle(carPark, lapId) {
  const info = readArticleInfo();
  const { articles = [] } = await chrome.storage.local.get('articles');
  const panel = openPanel();

  const taken = articles.find((a) => a.url === info.url || (info.doi && a.doi === info.doi));
  if (taken) {
    panel.appendChild(makeEl('p', 'rr-text rr-warn', `Spot's taken: already in ${taken.carPark}, spot ${taken.spot}`));
    return;
  }

  const article = {
    id: 'art-' + Date.now(),
    ...info,
    carPark,
    lapId,
    spot: articles.filter((a) => a.carPark === carPark).length + 1,
    note: '',
    savedAt: Date.now()
  };
  articles.push(article);
  await chrome.storage.local.set({ articles });

  document.getElementById('rr-park-btn').textContent = '🅿 Parked in ' + carPark;
  const car = makeEl('div', 'rr-mini-car');
  car.innerHTML = CAR_SVG; // our own fixed drawing, never page text
  panel.appendChild(car);
  panel.appendChild(makeEl('p', 'rr-text', `Parked in ${carPark}, spot ${article.spot}`));
  addNoteBox(panel, article.id);
}

// Adds the optional "valet note" box under a newly parked article.
function addNoteBox(panel, articleId) {
  const input = makeEl('input', 'rr-note');
  input.placeholder = 'Valet note (optional): why is it useful?';
  const save = makeEl('button', 'rr-save', 'Save note');
  save.addEventListener('click', async () => {
    const { articles = [] } = await chrome.storage.local.get('articles');
    const article = articles.find((a) => a.id === articleId);
    if (!article) return;
    article.note = input.value.trim();
    await chrome.storage.local.set({ articles });
    save.textContent = 'Saved ✓';
  });
  panel.append(input, save);
}

// Checks the saved pit stop and shows or hides it on this page.
async function checkPitStop() {
  const { pitStop } = await chrome.storage.local.get('pitStop');
  if (!pitStop) {
    hidePitStop();
    return;
  }
  if (pitShowing) return;
  pitShowing = true;
  // The 5-minute break starts the first time a page shows it.
  if (!pitStop.breakEndsAt) {
    pitStop.breakEndsAt = Date.now() + BREAK_MINUTES * 60000;
    await chrome.storage.local.set({ pitStop });
  }
  driveCar(() => showPitStop(pitStop));
}

// Drives the race car across the screen, then runs whenDone.
function driveCar(whenDone) {
  const car = makeEl('div', '');
  car.id = 'rr-car';
  car.innerHTML = CAR_SVG; // our own fixed drawing, never page text
  car.addEventListener('animationend', () => {
    car.remove();
    whenDone();
  });
  document.body.appendChild(car);
}

// Covers the page with the PIT STOP screen: the break countdown and the lap recap.
async function showPitStop(pitStop) {
  if (!pitShowing) return; // the break was ended while the car was driving
  const { laps = [], articles = [] } = await chrome.storage.local.get(['laps', 'articles']);
  const lapNumber = laps.findIndex((l) => l.id === pitStop.lapId) + 1;
  const lap = laps[lapNumber - 1];
  const parked = articles.filter((a) => a.lapId === pitStop.lapId);

  const screen = makeEl('div', '');
  screen.id = 'rr-pit';
  const countdown = makeEl('p', 'rr-countdown', '5:00');
  screen.append(makeEl('h1', 'rr-pit-title', 'PIT STOP'), countdown);

  if (lap) {
    const word = parked.length === 1 ? 'article' : 'articles';
    screen.appendChild(makeEl('p', 'rr-recap',
      `Lap ${lapNumber} done: ${lap.minutes} min, ${parked.length} ${word} parked in ${lap.carPark}`));
  }
  const list = makeEl('ul', 'rr-list');
  parked.forEach((a) => list.appendChild(makeEl('li', 'rr-item', a.title)));
  screen.appendChild(list);

  // Ending early takes two clicks so she can't skip by accident.
  const endEarly = makeEl('button', 'rr-end', 'End break early');
  endEarly.addEventListener('click', () => {
    const sure = makeEl('p', 'rr-sure', 'Are you sure?');
    const skip = makeEl('button', 'rr-end', 'Yes, skip');
    skip.addEventListener('click', endBreak);
    endEarly.replaceWith(sure, skip);
  });
  screen.appendChild(endEarly);
  document.body.appendChild(screen);

  // Count down from the saved end time, so every tab shows the same time.
  const updateCountdown = () => {
    const left = Math.max(0, pitStop.breakEndsAt - Date.now());
    const mins = Math.floor(left / 60000);
    const secs = Math.floor((left % 60000) / 1000);
    countdown.textContent = `${mins}:${String(secs).padStart(2, '0')}`;
    if (left === 0) endBreak();
  };
  updateCountdown();
  breakTimer = setInterval(updateCountdown, 1000);
}

// Ends the break for every tab by clearing the saved pit stop.
async function endBreak() {
  hidePitStop();
  await chrome.storage.local.set({ pitStop: null });
}

// Removes the car and the pit stop screen from this page.
function hidePitStop() {
  pitShowing = false;
  clearInterval(breakTimer);
  const car = document.getElementById('rr-car');
  const screen = document.getElementById('rr-pit');
  if (car) car.remove();
  if (screen) screen.remove();
}

// When the pit stop starts or ends in any tab, update this page too.
chrome.storage.onChanged.addListener((changes) => {
  if (changes.pitStop) checkPitStop();
});

// Answers the popup and background when they ask "is the content script on this page?"
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'rr-ping') sendResponse({ canPark: !window.rrNoParkButton });
});

// The popup sets rrNoParkButton when it brings the car to a site that isn't in the list.
if (!window.rrNoParkButton) addParkButton();
checkPitStop();
