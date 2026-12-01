// content.js: runs on the research sites. Adds the Park button and shows the car and the pit stop.

// These use var, not let/const: after an extension reload this file is injected again into the same
// tab, and let/const can't be declared twice ("Identifier has already been declared").
var pitShowing = false; // true while the car or the pit stop screen is on this page
var breakTimer = null;  // the 1-second countdown on the pit stop screen
var gameFrame = null;   // the mini-game's next animation frame, so it can be stopped
var gameKeys = null;    // the mini-game's arrow-key listener, so it can be removed

// Our own hand-drawn race car, seen from the side and facing right. It's fixed markup we wrote, never text from the page.
var CAR_SVG = `
<svg viewBox="0 0 240 100" xmlns="http://www.w3.org/2000/svg">
  <rect x="19" y="36" width="5" height="16" fill="#FFFFFF"/>
  <rect x="4" y="30" width="34" height="7" rx="2" fill="#FF2E88" stroke="#FFFFFF" stroke-width="1.5"/>
  <path d="M8 76 L8 56 Q8 50 16 50 H86 Q100 50 108 38 Q114 30 130 30 Q146 30 156 44 L226 58 Q236 62 234 70 L230 76 Z"
        fill="#0D0A1F" stroke="#FFFFFF" stroke-width="2"/>
  <path d="M110 40 Q116 33 130 33 Q142 33 150 44 Z" fill="#9B5CFF" fill-opacity="0.45" stroke="#FFFFFF" stroke-width="1.5"/>
  <circle cx="128" cy="40" r="5" fill="#FFFFFF"/>
  <rect x="130" y="38" width="3" height="4" fill="#00E5D4"/>
  <path d="M12 62 H226" stroke="#FF2E88" stroke-width="3"/>
  <path d="M12 68 H220" stroke="#9B5CFF" stroke-width="2"/>
  <rect x="222" y="59" width="8" height="3" fill="#00E5D4"/>
  <path d="M196 79 H229" stroke="#FFFFFF" stroke-width="2"/>
  <circle cx="52" cy="74" r="18" fill="#0D0A1F" stroke="#FFFFFF" stroke-width="2"/>
  <circle cx="52" cy="74" r="7" fill="#9B5CFF"/>
  <circle cx="52" cy="74" r="2.5" fill="#FFFFFF"/>
  <circle cx="188" cy="74" r="18" fill="#0D0A1F" stroke="#FFFFFF" stroke-width="2"/>
  <circle cx="188" cy="74" r="7" fill="#9B5CFF"/>
  <circle cx="188" cy="74" r="2.5" fill="#FFFFFF"/>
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
  // After a reload, the old script's button is still here but no longer works. Swap it for a new one.
  const oldButton = document.getElementById('rr-park-btn');
  if (oldButton) oldButton.remove();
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
    // Highest spot in this car park + 1, so two articles never share a spot after one is removed.
    spot: Math.max(0, ...articles.filter((a) => a.carPark === carPark).map((a) => a.spot)) + 1,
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
  const { pitStop, lastBreakMinutes } = await chrome.storage.local.get({ pitStop: null, lastBreakMinutes: 5 });
  if (!pitStop) {
    hidePitStop();
    return;
  }
  if (pitShowing) return;
  pitShowing = true;
  // The break (the length she picked in the popup) starts the first time a page shows it.
  if (!pitStop.breakEndsAt) {
    pitStop.breakEndsAt = Date.now() + lastBreakMinutes * 60000;
    await chrome.storage.local.set({ pitStop });
  }
  driveCar(() => showPitStop(pitStop));
}

// Drives the race car across the screen leaving a skid line, lets it fade, then runs whenDone.
function driveCar(whenDone) {
  const tracks = makeEl('div', '');
  tracks.id = 'rr-tracks';
  tracks.appendChild(makeEl('div', 'rr-track'));
  tracks.addEventListener('animationend', (event) => {
    if (event.animationName !== 'rr-tracks-fade') return; // wait for the fade, not the drawing
    tracks.remove();
    whenDone();
  });

  const car = makeEl('div', '');
  car.id = 'rr-car';
  car.innerHTML = CAR_SVG; // our own fixed drawing, never page text
  car.addEventListener('animationend', () => car.remove());

  document.body.append(tracks, car);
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

  // The mini-game stays hidden behind a button, so the break is still a break unless she wants to play.
  const play = makeEl('button', 'rr-end rr-play', 'Play a mini-game');
  play.addEventListener('click', () => openGame(play));
  screen.appendChild(play);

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

// Swaps the "Play a mini-game" button for the Dodge the Cones game: a score line, the road and a hint.
function openGame(playButton) {
  const game = makeEl('div', 'rr-game');
  const scoreText = makeEl('p', 'rr-score', 'Score: 0');
  const canvas = makeEl('canvas', 'rr-canvas');
  canvas.width = 240;
  canvas.height = 300;
  const help = makeEl('p', 'rr-help', '← → to switch lanes');
  game.append(scoreText, canvas, help);
  playButton.replaceWith(game);
  startGame(game, canvas, scoreText, help);
}

// Runs one round: cones fall down 3 lanes and the car dodges them until it hits one.
async function startGame(game, canvas, scoreText, help) {
  const { bestDodge } = await chrome.storage.local.get({ bestDodge: 0 });
  if (!pitShowing) return; // the break ended while the best score was loading

  const ctx = canvas.getContext('2d');
  const laneWidth = canvas.width / 3;
  const carY = canvas.height - 60; // the car stays near the bottom; only its lane changes
  let lane = 1;    // 0 = left, 1 = middle, 2 = right
  let cones = [];  // each cone is { lane, y }
  let score = 0;   // one point for every cone that gets past the car
  let frame = 0;
  scoreText.textContent = `Score: 0   Best: ${bestDodge}`;
  help.textContent = '← → to switch lanes';

  // Left and right arrows move the car one lane.
  gameKeys = (event) => {
    if (event.key === 'ArrowLeft') lane = Math.max(0, lane - 1);
    else if (event.key === 'ArrowRight') lane = Math.min(2, lane + 1);
    else return;
    event.preventDefault(); // stop the arrow keys from scrolling the page
  };
  window.addEventListener('keydown', gameKeys);

  // One frame of the game: move the cones, check for a crash, then draw everything.
  const tick = () => {
    frame++;
    const speed = 3 + score * 0.15; // gets faster with every cone she dodges
    if (frame % 35 === 0) cones.push({ lane: Math.floor(Math.random() * 3), y: -30 });
    cones.forEach((c) => { c.y += speed; });

    const passed = cones.filter((c) => c.y > canvas.height).length;
    score += passed;
    cones = cones.filter((c) => c.y <= canvas.height);
    const crashed = cones.some((c) => c.lane === lane && c.y + 28 > carY && c.y < carY + 44);

    drawRoad(ctx, canvas, laneWidth, frame * speed);
    cones.forEach((c) => drawCone(ctx, c.lane * laneWidth + laneWidth / 2, c.y));
    drawTopCar(ctx, lane * laneWidth + laneWidth / 2, carY);
    scoreText.textContent = `Score: ${score}   Best: ${Math.max(score, bestDodge)}`;

    if (crashed) endGame(game, canvas, scoreText, help, score, bestDodge);
    else gameFrame = requestAnimationFrame(tick);
  };
  gameFrame = requestAnimationFrame(tick);
}

// Stops the round, saves a new best score, and offers "Play again".
async function endGame(game, canvas, scoreText, help, score, bestDodge) {
  stopGame();
  help.textContent = score > bestDodge ? `Crash! New best: ${score}` : `Crash! Score: ${score}`;
  if (score > bestDodge) await chrome.storage.local.set({ bestDodge: score });
  const again = makeEl('button', 'rr-end rr-play', 'Play again');
  again.addEventListener('click', () => {
    again.remove();
    startGame(game, canvas, scoreText, help);
  });
  game.appendChild(again);
}

// Stops the game's animation and arrow-key listener.
function stopGame() {
  cancelAnimationFrame(gameFrame);
  window.removeEventListener('keydown', gameKeys);
}

// Draws the night road: Midnight background, teal edges and scrolling purple lane lines.
function drawRoad(ctx, canvas, laneWidth, distance) {
  ctx.fillStyle = '#0D0A1F';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#00E5D4';
  ctx.fillRect(0, 0, 3, canvas.height);
  ctx.fillRect(canvas.width - 3, 0, 3, canvas.height);
  ctx.strokeStyle = '#9B5CFF';
  ctx.lineWidth = 2;
  ctx.setLineDash([20, 20]);
  ctx.lineDashOffset = -distance; // moving the dashes down makes the road look like it's moving
  [1, 2].forEach((i) => {
    ctx.beginPath();
    ctx.moveTo(i * laneWidth, 0);
    ctx.lineTo(i * laneWidth, canvas.height);
    ctx.stroke();
  });
  ctx.setLineDash([]);
}

// Draws a hot pink traffic cone with a white band, centered on x, with its top at y.
function drawCone(ctx, x, y) {
  ctx.fillStyle = '#FF2E88';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + 14, y + 28);
  ctx.lineTo(x - 14, y + 28);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(x - 7, y + 13, 14, 4);
}

// Draws our car from above: white body, pink racing stripe, teal headlights. Centered on x, top at y.
function drawTopCar(ctx, x, y) {
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(x - 13, y, 26, 44);
  ctx.fillStyle = '#FF2E88';
  ctx.fillRect(x - 3, y, 6, 44);
  ctx.fillStyle = '#00E5D4';
  ctx.fillRect(x - 11, y, 6, 4);
  ctx.fillRect(x + 5, y, 6, 4);
  ctx.fillStyle = '#9B5CFF';
  ctx.fillRect(x - 10, y + 12, 20, 8); // windshield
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
  stopGame();
  const car = document.getElementById('rr-car');
  const tracks = document.getElementById('rr-tracks');
  const screen = document.getElementById('rr-pit');
  if (car) car.remove();
  if (tracks) tracks.remove();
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
