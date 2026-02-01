export interface SiteTimeEntry {
  domain: string;
  totalSeconds: number;
  lastVisit: number;
  visits: number;
}

export interface DailyUsage {
  [domain: string]: SiteTimeEntry;
}

export interface UsageData {
  [dateKey: string]: DailyUsage;
}

export interface UserProfile {
  hourlyRate: number;
  currency: string;
  surveyCompleted: boolean;
  setupDate: number;
}

export interface Milestone {
  id: string;
  title: string;
  description: string;
  thresholdMinutes: number;
  achieved: boolean;
  achievedDate?: number;
}

export interface StorageSchema {
  userProfile: UserProfile;
  usageData: UsageData;
  milestones: Milestone[];
  activeTracking: {
    domain: string | null;
    startTime: number | null;
  };
}

export interface TrackingMessage {
  type: 'PAGE_ACTIVE' | 'PAGE_IDLE' | 'PAGE_CLOSED';
  domain: string;
  timestamp: number;
}

export interface CostSummary {
  domain: string;
  totalMinutes: number;
  totalCost: number;
  visits: number;
}

export const DEFAULT_PROFILE: UserProfile = {
  hourlyRate: 25,
  currency: 'USD',
  surveyCompleted: false,
  setupDate: Date.now(),
};

export const DEFAULT_MILESTONES: Milestone[] = [
  {
    id: 'first-hour',
    title: 'First Hour Tracked',
    description: 'You\'ve tracked your first hour of browsing!',
    thresholdMinutes: 60,
    achieved: false,
  },
  {
    id: 'awareness-5h',
    title: 'Awareness Builder',
    description: '5 hours tracked — awareness is the first step to change.',
    thresholdMinutes: 300,
    achieved: false,
  },
  {
    id: 'insight-24h',
    title: 'Deep Insight',
    description: '24 hours tracked — you now have real data on your habits.',
    thresholdMinutes: 1440,
    achieved: false,
  },
  {
    id: 'master-100h',
    title: 'Habit Master',
    description: '100 hours tracked — you\'re in full control of your time.',
    thresholdMinutes: 6000,
    achieved: false,
  },
];
