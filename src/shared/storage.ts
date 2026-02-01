import {
  StorageSchema,
  UserProfile,
  UsageData,
  Milestone,
  SiteTimeEntry,
  DEFAULT_PROFILE,
  DEFAULT_MILESTONES,
} from './types';

function getTodayKey(): string {
  return new Date().toISOString().split('T')[0];
}

async function get<K extends keyof StorageSchema>(
  key: K
): Promise<StorageSchema[K] | undefined> {
  const result = await chrome.storage.local.get(key);
  return result[key] as StorageSchema[K] | undefined;
}

async function set<K extends keyof StorageSchema>(
  key: K,
  value: StorageSchema[K]
): Promise<void> {
  await chrome.storage.local.set({ [key]: value });
}

export async function getUserProfile(): Promise<UserProfile> {
  const profile = await get('userProfile');
  return profile ?? { ...DEFAULT_PROFILE, setupDate: Date.now() };
}

export async function saveUserProfile(profile: UserProfile): Promise<void> {
  await set('userProfile', profile);
}

export async function getUsageData(): Promise<UsageData> {
  const data = await get('usageData');
  return data ?? {};
}

export async function recordTime(
  domain: string,
  seconds: number
): Promise<void> {
  const usageData = await getUsageData();
  const dateKey = getTodayKey();

  if (!usageData[dateKey]) {
    usageData[dateKey] = {};
  }

  const existing: SiteTimeEntry = usageData[dateKey][domain] ?? {
    domain,
    totalSeconds: 0,
    lastVisit: Date.now(),
    visits: 0,
  };

  existing.totalSeconds += seconds;
  existing.lastVisit = Date.now();
  existing.visits += 1;
  usageData[dateKey][domain] = existing;

  await set('usageData', usageData);
}

export async function getMilestones(): Promise<Milestone[]> {
  const milestones = await get('milestones');
  return milestones ?? [...DEFAULT_MILESTONES];
}

export async function saveMilestones(milestones: Milestone[]): Promise<void> {
  await set('milestones', milestones);
}

export async function getActiveTracking(): Promise<StorageSchema['activeTracking']> {
  const tracking = await get('activeTracking');
  return tracking ?? { domain: null, startTime: null };
}

export async function setActiveTracking(
  domain: string | null,
  startTime: number | null
): Promise<void> {
  await set('activeTracking', { domain, startTime });
}

export async function getTotalTrackedMinutes(): Promise<number> {
  const usageData = await getUsageData();
  let totalSeconds = 0;

  for (const dateKey of Object.keys(usageData)) {
    for (const domain of Object.keys(usageData[dateKey])) {
      totalSeconds += usageData[dateKey][domain].totalSeconds;
    }
  }

  return totalSeconds / 60;
}
