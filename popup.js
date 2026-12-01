// popup.js: the Timer, Car Parks and Stats tabs.

let state = {};         // the latest data saved in chrome.storage.local
let selectedPark = '';  // which car park the Car Parks tab is showing
let chosenPark = '';    // which car park the Timer tab's ‹ › picker is showing
let countdownId = null; // the popup's 1-second countdown (fine here: only the background must not use timers)

const $ = (id) => document.getElementById(id);

// Makes an element with a class and plain text (textContent, so page titles can't run as code).
function makeEl(tag, className, text) {
  const el = document.createElement(tag);
  el.className = className;
  if (text) el.textContent = text;
  return el;
}

// Loads everything from chrome.storage.local, with empty defaults for a fresh install.
async function loadState() {
  state = await chrome.storage.local.get({
    carParks: [],
    articles: [],
    laps: [],
    currentLap: null,
    pitStop: null,
    lastCarPark: '',
    lastMinutes: 30,
    lastBreakMinutes: 5,
    lastLapCount: 1
  });
}

// Reloads the saved data and redraws all three tabs.
async function render() {
  await loadState();
  renderTimer();
  renderCarParks();
  renderStats();
}

// Shows one tab and hides the other two.
function showTab(name) {
  document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
  document.querySelectorAll('.panel').forEach((p) => { p.hidden = p.id !== name; });
}

// Turns a box red with a hint, or clears it when the message is empty.
function showError(box, errorId, message) {
  box.classList.toggle('invalid', Boolean(message));
  $(errorId).textContent = message;
}

// ---------- Timer tab ----------

// Shows the lap setup, or the big countdown if a lap is running.
function renderTimer() {
  const lap = state.currentLap;
  $('setup').hidden = Boolean(lap);
  $('running').hidden = !lap;
  $('pit-banner').hidden = !state.pitStop;

  // Keep her choice in the picker, or start on her last car park (or the first one).
  if (!state.carParks.includes(chosenPark)) {
    chosenPark = state.carParks.includes(state.lastCarPark) ? state.lastCarPark : (state.carParks[0] || '');
  }
  $('carpark-name').textContent = chosenPark;

  const noCarParks = state.carParks.length === 0;
  $('first-carpark').hidden = !noCarParks;
  $('carpark-row').hidden = noCarParks;
  $('start').disabled = noCarParks;

  clearInterval(countdownId);
  if (lap) {
    const paused = lap.pausedLeft !== undefined;
    const raceLaps = lap.raceLaps || 1; // laps started before this feature have no raceLaps
    const which = raceLaps > 1 ? `Lap ${lap.lapOfRace} of ${raceLaps}` : 'Lap';
    $('lap-label').textContent = which + ' for ' + lap.carPark + (paused ? ' (paused)' : '');
    $('pause').textContent = paused ? 'Resume' : 'Pause';
    tick();
    countdownId = setInterval(tick, 1000);
  }
}

// Works out the time left from the lap's saved end time and updates the countdown and road.
function tick() {
  const lap = state.currentLap;
  if (!lap) return;
  // While paused, the time left is frozen at what was saved when she clicked Pause.
  const left = lap.pausedLeft !== undefined ? lap.pausedLeft : Math.max(0, lap.endsAt - Date.now());
  const mins = Math.floor(left / 60000);
  const secs = Math.floor((left % 60000) / 1000);
  $('countdown').textContent = `${mins}:${String(secs).padStart(2, '0')}`;
  const done = 1 - left / (lap.minutes * 60000);
  $('road-fill').style.width = (done * 100) + '%';
}

// Moves the car park picker one step left (-1) or right (+1), wrapping around at the ends.
function stepCarPark(direction) {
  const parks = state.carParks;
  if (parks.length === 0) return;
  const i = parks.indexOf(chosenPark);
  chosenPark = parks[(i + direction + parks.length) % parks.length];
  $('carpark-name').textContent = chosenPark;
}

// Moves the lap length to the next multiple of 5 down (-1) or up (+1), kept between 1 and 120.
function stepMinutes(direction) {
  const box = $('minutes');
  const now = Number(box.value) || 30;
  const next = direction > 0 ? Math.floor(now / 5) * 5 + 5 : Math.ceil(now / 5) * 5 - 5;
  box.value = Math.min(120, Math.max(1, next));
  showError(box, 'minutes-error', '');
}

// Moves the pit stop length one minute down (-1) or up (+1), kept between 1 and 30.
function stepBreak(direction) {
  const box = $('break-minutes');
  const now = Number(box.value) || 5;
  box.value = Math.min(30, Math.max(1, Math.round(now) + direction));
  showError(box, 'break-error', '');
}

// Moves the number of laps one down (-1) or up (+1), kept between 1 and 10.
function stepLapCount(direction) {
  const box = $('lap-count');
  const now = Number(box.value) || 1;
  box.value = Math.min(10, Math.max(1, Math.round(now) + direction));
  showError(box, 'count-error', '');
}

// Adds a new car park after checking the name isn't blank or already used.
async function addCarPark() {
  const input = $('new-carpark');
  const name = input.value.trim();
  const taken = state.carParks.find((p) => p.toLowerCase() === name.toLowerCase());
  let error = '';
  if (!name) error = 'Give your car park a name.';
  else if (taken) error = `You already have a car park called ${taken}.`;
  showError(input, 'carpark-error', error);
  if (error) return;

  input.value = '';
  chosenPark = name; // show the new car park in the picker
  await chrome.storage.local.set({ carParks: [...state.carParks, name] });
  await render();
}

// Checks the inputs, saves the lap with its end time, and sets the alarms that end it.
async function startLap() {
  const carPark = chosenPark;
  const minutes = Number($('minutes').value);
  const minutesOk = Number.isInteger(minutes) && minutes >= 1 && minutes <= 120;
  showError($('carpark-row'), 'start-error', carPark ? '' : 'Pick a car park first.');
  showError($('minutes'), 'minutes-error', minutesOk ? '' : 'Pick 1–120 minutes.');
  const breakMinutes = Number($('break-minutes').value);
  const breakOk = Number.isInteger(breakMinutes) && breakMinutes >= 1 && breakMinutes <= 30;
  showError($('break-minutes'), 'break-error', breakOk ? '' : 'Pick 1–30 minutes.');
  const lapCount = Number($('lap-count').value);
  const countOk = Number.isInteger(lapCount) && lapCount >= 1 && lapCount <= 10;
  showError($('lap-count'), 'count-error', countOk ? '' : 'Pick 1–10 laps.');
  if (!carPark || !minutesOk || !breakOk || !countOk) return;

  const now = Date.now();
  const currentLap = {
    id: 'lap-' + now,
    carPark,
    minutes,
    startedAt: now,
    endsAt: now + minutes * 60000,
    lapOfRace: 1,      // which lap of the race this is
    raceLaps: lapCount // how many laps the whole race has
  };
  await chrome.storage.local.set({ currentLap, pitStop: null, lastCarPark: carPark, lastMinutes: minutes, lastBreakMinutes: breakMinutes, lastLapCount: lapCount });
  await chrome.alarms.create('rr-lap-end', { when: currentLap.endsAt });
  await chrome.alarms.create('rr-tick', { when: now + 60000, periodInMinutes: 1 });
}

// Pauses the running lap (saves the time left and cancels the alarms), or resumes a paused one.
async function togglePause() {
  const lap = state.currentLap;
  if (!lap) return;
  const now = Date.now();

  if (lap.pausedLeft === undefined) {
    await chrome.alarms.clear('rr-lap-end');
    await chrome.alarms.clear('rr-tick');
    await chrome.storage.local.set({ currentLap: { ...lap, pausedLeft: Math.max(0, lap.endsAt - now) } });
  } else {
    const { pausedLeft, ...rest } = lap;
    const currentLap = { ...rest, endsAt: now + pausedLeft };
    await chrome.storage.local.set({ currentLap });
    await chrome.alarms.create('rr-lap-end', { when: currentLap.endsAt });
    await chrome.alarms.create('rr-tick', { when: now + 60000, periodInMinutes: 1 });
  }
}

// Stops the lap early: no pit stop, and it isn't counted in Stats. Articles she parked stay parked.
async function stopLap() {
  await chrome.alarms.clear('rr-lap-end');
  await chrome.alarms.clear('rr-tick');
  await chrome.storage.local.set({ currentLap: null });
}

// Checks the open tab: says "Can't park here" if the Park button isn't there,
// and brings the car and pit stop to it if a pit stop is waiting.
async function checkActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) return;

  let reply = null;
  try {
    reply = await chrome.tabs.sendMessage(tab.id, { type: 'rr-ping' });
  } catch (e) {
    reply = null; // no content script on this page
  }
  if (reply && reply.canPark) return;
  $('page-status').textContent = "Can't park here";

  if (reply || !state.pitStop) return; // car already brought here, or no pit stop waiting
  try {
    // activeTab lets us change this one tab because she clicked the icon.
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: () => { window.rrNoParkButton = true; } });
    await chrome.scripting.insertCSS({ target: { tabId: tab.id }, files: ['content.css'] });
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
  } catch (e) {
    // Pages like chrome://extensions can't be changed by any extension.
  }
}

// ---------- Car Parks tab ----------

// Shows a neon sign for each car park and the parking tickets in the chosen one.
function renderCarParks() {
  if (!state.carParks.includes(selectedPark)) selectedPark = state.carParks[0] || '';

  const signs = $('signs');
  signs.replaceChildren();
  state.carParks.forEach((name) => {
    const sign = makeEl('button', name === selectedPark ? 'sign active' : 'sign', name);
    sign.addEventListener('click', () => {
      selectedPark = name;
      renderCarParks();
    });
    signs.appendChild(sign);
  });

  // The add-a-link form and Remove button only make sense once a car park exists.
  $('park-tools').hidden = !selectedPark;
  const removeBtn = $('remove-carpark');
  delete removeBtn.dataset.armed; // forget a half-done "are you sure?" when the view redraws
  removeBtn.textContent = 'Remove ' + selectedPark;
  showError(removeBtn, 'remove-error', '');

  const tickets = $('tickets');
  tickets.replaceChildren();
  const parked = state.articles.filter((a) => a.carPark === selectedPark);
  if (parked.length === 0) {
    tickets.appendChild(makeEl('p', 'empty', 'No cars parked yet.'));
    return;
  }
  parked.forEach((a) => {
    const ticket = makeEl('button', 'ticket');
    const date = a.date || new Date(a.savedAt).toLocaleDateString();
    ticket.append(
      makeEl('span', 'spot', 'SPOT ' + a.spot),
      makeEl('span', 'ticket-title', a.title),
      makeEl('span', 'ticket-meta', `${a.source} · ${date}`)
    );
    if (a.note) ticket.appendChild(makeEl('span', 'ticket-note', 'Valet note: ' + a.note));
    ticket.addEventListener('click', () => chrome.tabs.create({ url: a.url }));

    const remove = makeEl('button', 'remove-btn', '×');
    remove.title = 'Remove this article';
    remove.addEventListener('click', () => removeArticle(a.id));

    const wrap = makeEl('div', 'ticket-wrap');
    wrap.append(ticket, remove);
    tickets.appendChild(wrap);
  });
}

// Deletes one parked article. The Car Parks tab redraws itself when storage changes.
async function removeArticle(articleId) {
  await chrome.storage.local.set({ articles: state.articles.filter((a) => a.id !== articleId) });
}

// Deletes the chosen car park and all its articles. The first click asks "are you sure", the second deletes.
async function removeCarPark() {
  const button = $('remove-carpark');
  const name = selectedPark;
  if (state.currentLap && state.currentLap.carPark === name) {
    showError(button, 'remove-error', `Stop the lap for ${name} first.`);
    return;
  }
  if (!button.dataset.armed) {
    const count = state.articles.filter((a) => a.carPark === name).length;
    button.dataset.armed = 'yes';
    button.textContent = `Sure? Remove ${name} and its ${count} ${count === 1 ? 'article' : 'articles'}`;
    return;
  }
  await chrome.storage.local.set({
    carParks: state.carParks.filter((p) => p !== name),
    articles: state.articles.filter((a) => a.carPark !== name)
  });
}

// Saves a link she pastes in as a parking ticket in the car park she's looking at.
async function addManualArticle() {
  const urlBox = $('manual-url');
  let link = null;
  try {
    link = new URL(urlBox.value.trim());
  } catch (e) {
    link = null; // not a link at all
  }
  const linkOk = link && (link.protocol === 'https:' || link.protocol === 'http:');
  showError(urlBox, 'manual-error', linkOk ? '' : 'Paste a full link that starts with https://');
  if (!linkOk) return;

  // Same address format as the Park button, so the duplicate check works across both.
  const url = link.origin + link.pathname + link.search;
  const taken = state.articles.find((a) => a.url === url);
  if (taken) {
    showError(urlBox, 'manual-error', `Spot's taken: already in ${taken.carPark}, spot ${taken.spot}`);
    return;
  }

  const lap = state.currentLap;
  const carPark = selectedPark;
  const inPark = state.articles.filter((a) => a.carPark === carPark);
  const article = {
    id: 'art-' + Date.now(),
    url,
    title: $('manual-title').value.trim() || url,
    authors: '',
    date: '',
    doi: '',
    source: link.hostname,
    carPark,
    lapId: lap && lap.carPark === carPark ? lap.id : null, // only joins the lap if it's for this car park
    spot: Math.max(0, ...inPark.map((a) => a.spot)) + 1,
    note: $('manual-note').value.trim(),
    savedAt: Date.now()
  };
  urlBox.value = '';
  $('manual-title').value = '';
  $('manual-note').value = '';
  await chrome.storage.local.set({ articles: [...state.articles, article] });
}

// ---------- Stats tab ----------

// Returns the time of the most recent Monday at midnight, when the weekly stats start.
function startOfWeek() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  const daysSinceMonday = (d.getDay() + 6) % 7; // getDay(): Sunday is 0, Monday is 1
  d.setDate(d.getDate() - daysSinceMonday);
  return d.getTime();
}

// Shows this week's laps, focus minutes and articles for each car park as neon bars.
function renderStats() {
  const body = $('stats-body');
  body.replaceChildren();
  const weekStart = startOfWeek();
  const laps = state.laps.filter((l) => l.endedAt >= weekStart);
  const articles = state.articles.filter((a) => a.savedAt >= weekStart);

  if (laps.length === 0) {
    body.appendChild(makeEl('p', 'empty', 'No laps yet this week.'));
    return;
  }

  const totalMinutes = laps.reduce((sum, l) => sum + l.minutes, 0);
  body.appendChild(makeEl('p', 'totals', `${laps.length} laps · ${totalMinutes} focus min`));

  const rows = state.carParks.map((name) => {
    const parkLaps = laps.filter((l) => l.carPark === name);
    return {
      name,
      laps: parkLaps.length,
      minutes: parkLaps.reduce((sum, l) => sum + l.minutes, 0),
      articles: articles.filter((a) => a.carPark === name).length
    };
  }).filter((r) => r.laps > 0 || r.articles > 0);

  const mostMinutes = Math.max(...rows.map((r) => r.minutes), 1);
  rows.forEach((r) => {
    const row = makeEl('div', 'stat-row');
    const bar = makeEl('div', 'stat-bar');
    bar.style.width = (r.minutes / mostMinutes * 100) + '%';
    row.append(
      makeEl('div', 'stat-name', r.name),
      bar,
      makeEl('div', 'stat-detail', `${r.laps} laps · ${r.minutes} min · ${r.articles} articles`)
    );
    body.appendChild(row);
  });
}

// ---------- Start ----------

// Hooks up the buttons and draws the popup when it opens.
async function init() {
  document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));
  $('park-prev').addEventListener('click', () => stepCarPark(-1));
  $('park-next').addEventListener('click', () => stepCarPark(1));
  $('min-down').addEventListener('click', () => stepMinutes(-1));
  $('min-up').addEventListener('click', () => stepMinutes(1));
  $('break-down').addEventListener('click', () => stepBreak(-1));
  $('break-up').addEventListener('click', () => stepBreak(1));
  $('count-down').addEventListener('click', () => stepLapCount(-1));
  $('count-up').addEventListener('click', () => stepLapCount(1));
  $('add-carpark').addEventListener('click', addCarPark);
  $('start').addEventListener('click', startLap);
  $('pause').addEventListener('click', togglePause);
  $('stop').addEventListener('click', stopLap);
  $('manual-add').addEventListener('click', addManualArticle);
  $('remove-carpark').addEventListener('click', removeCarPark);
  chrome.storage.onChanged.addListener(render);

  await render();
  $('minutes').value = state.lastMinutes;
  $('break-minutes').value = state.lastBreakMinutes;
  $('lap-count').value = state.lastLapCount;
  checkActiveTab();
}

init();
