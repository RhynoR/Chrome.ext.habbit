import { TrackingMessage } from '../shared/types';

const IDLE_TIMEOUT_MS = 60_000;

let idleTimer: ReturnType<typeof setTimeout> | null = null;
let isActive = true;

function getDomain(): string {
  return window.location.hostname;
}

function sendMessage(message: TrackingMessage): void {
  chrome.runtime.sendMessage(message).catch(() => {
    // Extension context may be invalidated
  });
}

function notifyActive(): void {
  if (!isActive) {
    isActive = true;
    sendMessage({
      type: 'PAGE_ACTIVE',
      domain: getDomain(),
      timestamp: Date.now(),
    });
  }
  resetIdleTimer();
}

function notifyIdle(): void {
  if (isActive) {
    isActive = false;
    sendMessage({
      type: 'PAGE_IDLE',
      domain: getDomain(),
      timestamp: Date.now(),
    });
  }
}

function resetIdleTimer(): void {
  if (idleTimer) {
    clearTimeout(idleTimer);
  }
  idleTimer = setTimeout(notifyIdle, IDLE_TIMEOUT_MS);
}

const ACTIVITY_EVENTS: (keyof DocumentEventMap)[] = [
  'mousemove',
  'keydown',
  'scroll',
  'click',
  'touchstart',
];

for (const event of ACTIVITY_EVENTS) {
  document.addEventListener(event, notifyActive, { passive: true });
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    notifyActive();
  } else {
    notifyIdle();
  }
});

window.addEventListener('beforeunload', () => {
  sendMessage({
    type: 'PAGE_CLOSED',
    domain: getDomain(),
    timestamp: Date.now(),
  });
});

notifyActive();
