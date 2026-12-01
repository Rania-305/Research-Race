// background.js: ends laps with chrome.alarms and keeps the icon badge up to date.
// No setTimeout/setInterval here: Chrome puts this script to sleep, but alarms still wake it.

// When an alarm goes off, end the lap or refresh the minutes on the badge.
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'rr-lap-end') await endLap();
  if (alarm.name === 'rr-tick') await updateBadge();
});

// When saved data changes (lap started, break over), refresh the badge.
chrome.storage.onChanged.addListener(() => {
  updateBadge();
});

// When the extension is installed, reloaded or updated, the research tabs that are already open lose
// their content script (Chrome cuts it off). Put a fresh one in each, so the car still drives there.
chrome.runtime.onInstalled.addListener(async () => {
  const matches = chrome.runtime.getManifest().content_scripts[0].matches;
  const tabs = await chrome.tabs.query({ url: matches });
  for (const tab of tabs) {
    try {
      await chrome.scripting.insertCSS({ target: { tabId: tab.id }, files: ['content.css'] });
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
    } catch (e) {
      // Some tabs can't be changed (for example, a page that failed to load). Skip them.
    }
  }
});

// When Chrome starts, put the badge back from the saved data.
chrome.runtime.onStartup.addListener(() => {
  updateBadge();
});

// Shows the minutes left during a lap, PIT during a pit stop, or nothing.
async function updateBadge() {
  const { currentLap, pitStop } = await chrome.storage.local.get(['currentLap', 'pitStop']);
  if (currentLap) {
    // A paused lap keeps the time left it had when she clicked Pause.
    const msLeft = currentLap.pausedLeft !== undefined ? currentLap.pausedLeft : currentLap.endsAt - Date.now();
    const minutesLeft = Math.max(0, Math.ceil(msLeft / 60000));
    await chrome.action.setBadgeBackgroundColor({ color: '#9B5CFF' });
    await chrome.action.setBadgeText({ text: String(minutesLeft) });
  } else if (pitStop) {
    await chrome.action.setBadgeBackgroundColor({ color: '#FF2E88' });
    await chrome.action.setBadgeText({ text: 'PIT' });
  } else {
    await chrome.action.setBadgeText({ text: '' });
  }
}

// Saves the finished lap, starts the pit stop, and sends a notification if she's not on a research site.
async function endLap() {
  const { currentLap, laps = [] } = await chrome.storage.local.get(['currentLap', 'laps']);
  if (!currentLap) return;

  laps.push({
    id: currentLap.id,
    carPark: currentLap.carPark,
    minutes: currentLap.minutes,
    startedAt: currentLap.startedAt,
    endedAt: Date.now()
  });
  await chrome.alarms.clear('rr-tick');
  // Every research tab is listening for pitStop to change, and shows the car and the pit stop.
  await chrome.storage.local.set({ laps, currentLap: null, pitStop: { lapId: currentLap.id, breakEndsAt: null } });

  // Ask the tab she's looking at if our content script is there. If nobody answers, it's not a research site.
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  let onResearchSite = false;
  if (tab) {
    try {
      const reply = await chrome.tabs.sendMessage(tab.id, { type: 'rr-ping' });
      onResearchSite = Boolean(reply && reply.canPark);
    } catch (e) {
      onResearchSite = false;
    }
  }
  if (!onResearchSite) {
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icons/icon128.png',
      title: 'Research Race',
      message: 'Pit stop! Time for a break.'
    });
  }
}
