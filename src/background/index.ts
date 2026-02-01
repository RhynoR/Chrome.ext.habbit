import {
  recordTime,
  getActiveTracking,
  setActiveTracking,
  getMilestones,
  saveMilestones,
  getTotalTrackedMinutes,
} from '../shared/storage';
import { TrackingMessage } from '../shared/types';

const FLUSH_INTERVAL_SECONDS = 30;
const ALARM_NAME = 'flush-tracking';

async function flushActiveTime(): Promise<void> {
  const tracking = await getActiveTracking();

  if (tracking.domain && tracking.startTime) {
    const elapsed = Math.floor((Date.now() - tracking.startTime) / 1000);

    if (elapsed > 0) {
      await recordTime(tracking.domain, elapsed);
      await setActiveTracking(tracking.domain, Date.now());
      await checkMilestones();
    }
  }
}

async function startTracking(domain: string): Promise<void> {
  await flushActiveTime();
  await setActiveTracking(domain, Date.now());
}

async function stopTracking(): Promise<void> {
  await flushActiveTime();
  await setActiveTracking(null, null);
}

async function checkMilestones(): Promise<void> {
  const totalMinutes = await getTotalTrackedMinutes();
  const milestones = await getMilestones();
  let updated = false;

  for (const milestone of milestones) {
    if (!milestone.achieved && totalMinutes >= milestone.thresholdMinutes) {
      milestone.achieved = true;
      milestone.achievedDate = Date.now();
      updated = true;

      chrome.notifications.create(milestone.id, {
        type: 'basic',
        iconUrl: chrome.runtime.getURL('assets/icon128.png'),
        title: milestone.title,
        message: milestone.description,
      });
    }
  }

  if (updated) {
    await saveMilestones(milestones);
  }
}

chrome.runtime.onMessage.addListener(
  (message: TrackingMessage, _sender, sendResponse) => {
    const handle = async () => {
      switch (message.type) {
        case 'PAGE_ACTIVE':
          await startTracking(message.domain);
          break;
        case 'PAGE_IDLE':
        case 'PAGE_CLOSED':
          await stopTracking();
          break;
      }
    };

    handle().then(() => sendResponse({ ok: true }));
    return true;
  }
);

chrome.tabs.onActivated.addListener(async (activeInfo) => {
  try {
    const tab = await chrome.tabs.get(activeInfo.tabId);
    if (tab.url) {
      const url = new URL(tab.url);
      if (url.protocol === 'http:' || url.protocol === 'https:') {
        await startTracking(url.hostname);
        return;
      }
    }
  } catch {
    // Tab may not exist
  }
  await stopTracking();
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo) => {
  if (changeInfo.status === 'complete') {
    try {
      const tab = await chrome.tabs.get(tabId);
      const [activeTab] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });
      if (activeTab && activeTab.id === tabId && tab.url) {
        const url = new URL(tab.url);
        if (url.protocol === 'http:' || url.protocol === 'https:') {
          await startTracking(url.hostname);
        }
      }
    } catch {
      // Tab may not exist
    }
  }
});

chrome.windows.onFocusChanged.addListener(async (windowId) => {
  if (windowId === chrome.windows.WINDOW_ID_NONE) {
    await stopTracking();
    return;
  }

  try {
    const [activeTab] = await chrome.tabs.query({
      active: true,
      windowId,
    });
    if (activeTab?.url) {
      const url = new URL(activeTab.url);
      if (url.protocol === 'http:' || url.protocol === 'https:') {
        await startTracking(url.hostname);
        return;
      }
    }
  } catch {
    // Window/tab may not exist
  }
  await stopTracking();
});

chrome.alarms.create(ALARM_NAME, {
  periodInMinutes: FLUSH_INTERVAL_SECONDS / 60,
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === ALARM_NAME) {
    await flushActiveTime();
  }
});

chrome.runtime.onInstalled.addListener(() => {
  console.log('Habit Cost Tracker installed');
});
