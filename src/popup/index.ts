import './popup.css';
import { Chart, registerables } from 'chart.js';
import {
  getUserProfile,
  saveUserProfile,
  getUsageData,
  getMilestones,
} from '../shared/storage';
import { UserProfile, CostSummary } from '../shared/types';

Chart.register(...registerables);

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$',
  EUR: '\u20ac',
  GBP: '\u00a3',
  JPY: '\u00a5',
  CAD: 'C$',
  AUD: 'A$',
};

let costChart: Chart | null = null;

function $(id: string): HTMLElement {
  return document.getElementById(id)!;
}

function showSection(id: string): void {
  document.querySelectorAll('.section').forEach((el) => {
    el.classList.add('hidden');
  });
  $(id).classList.remove('hidden');
}

function formatCurrency(amount: number, currency: string): string {
  const sym = CURRENCY_SYMBOLS[currency] ?? '$';
  return `${sym}${amount.toFixed(2)}`;
}

function formatTime(minutes: number): string {
  if (minutes < 60) {
    return `${Math.round(minutes)}m`;
  }
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return `${h}h ${m}m`;
}

async function initApp(): Promise<void> {
  const profile = await getUserProfile();

  if (!profile.surveyCompleted) {
    showSection('survey-section');
    initSurvey();
  } else {
    showSection('dashboard-section');
    await renderDashboard(profile);
  }

  initSettings(profile);
}

function initSurvey(): void {
  const form = $('survey-form') as HTMLFormElement;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const rate = parseFloat(($('hourly-rate') as HTMLInputElement).value);
    const currency = ($('currency') as HTMLSelectElement).value;

    const profile: UserProfile = {
      hourlyRate: rate,
      currency,
      surveyCompleted: true,
      setupDate: Date.now(),
    };

    await saveUserProfile(profile);
    showSection('dashboard-section');
    await renderDashboard(profile);
  });
}

function initSettings(profile: UserProfile): void {
  $('settings-btn').addEventListener('click', () => {
    ($('settings-rate') as HTMLInputElement).value = String(profile.hourlyRate);
    ($('settings-currency') as HTMLSelectElement).value = profile.currency;
    showSection('settings-section');
  });

  $('settings-back').addEventListener('click', () => {
    showSection('dashboard-section');
  });

  ($('settings-form') as HTMLFormElement).addEventListener(
    'submit',
    async (e) => {
      e.preventDefault();
      profile.hourlyRate = parseFloat(
        ($('settings-rate') as HTMLInputElement).value
      );
      profile.currency = ($('settings-currency') as HTMLSelectElement).value;
      await saveUserProfile(profile);
      showSection('dashboard-section');
      await renderDashboard(profile);
    }
  );
}

async function renderDashboard(profile: UserProfile): Promise<void> {
  const usageData = await getUsageData();
  const todayKey = new Date().toISOString().split('T')[0];
  const todayUsage = usageData[todayKey] ?? {};

  const costPerSecond = profile.hourlyRate / 3600;
  const summaries: CostSummary[] = [];

  let todayTotalSeconds = 0;

  for (const [domain, entry] of Object.entries(todayUsage)) {
    todayTotalSeconds += entry.totalSeconds;
    summaries.push({
      domain,
      totalMinutes: entry.totalSeconds / 60,
      totalCost: entry.totalSeconds * costPerSecond,
      visits: entry.visits,
    });
  }

  summaries.sort((a, b) => b.totalCost - a.totalCost);

  const todayCost = todayTotalSeconds * costPerSecond;
  const todayMinutes = todayTotalSeconds / 60;

  $('today-cost').textContent = formatCurrency(todayCost, profile.currency);
  $('today-time').textContent = formatTime(todayMinutes);
  $('top-site').textContent =
    summaries.length > 0 ? summaries[0].domain : '\u2014';

  renderSiteList(summaries, profile.currency);
  renderChart(summaries, profile.currency);
  await renderMilestones();
}

function renderSiteList(summaries: CostSummary[], currency: string): void {
  const container = $('site-list');
  container.innerHTML = '';

  const top = summaries.slice(0, 8);

  for (const s of top) {
    const item = document.createElement('div');
    item.className = 'site-item';
    item.innerHTML = `
      <span class="site-domain">${escapeHtml(s.domain)}</span>
      <div class="site-stats">
        <span class="site-cost">${formatCurrency(s.totalCost, currency)}</span>
        <span class="site-time">${formatTime(s.totalMinutes)}</span>
      </div>
    `;
    container.appendChild(item);
  }

  if (summaries.length === 0) {
    container.innerHTML =
      '<div class="site-item"><span class="site-domain">No data yet. Keep browsing!</span></div>';
  }
}

function renderChart(summaries: CostSummary[], currency: string): void {
  const canvas = $('cost-chart') as HTMLCanvasElement;
  const top5 = summaries.slice(0, 5);

  if (costChart) {
    costChart.destroy();
  }

  const sym = CURRENCY_SYMBOLS[currency] ?? '$';

  costChart = new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels: top5.map((s) => s.domain),
      datasets: [
        {
          data: top5.map((s) => parseFloat(s.totalCost.toFixed(2))),
          backgroundColor: [
            '#6c5ce7',
            '#e74c3c',
            '#f39c12',
            '#2ecc71',
            '#3498db',
          ],
          borderWidth: 0,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'right',
          labels: {
            color: '#8888a0',
            font: { size: 11 },
            padding: 8,
            boxWidth: 12,
          },
        },
        tooltip: {
          callbacks: {
            label: (ctx) => ` ${sym}${ctx.parsed.toFixed(2)}`,
          },
        },
      },
    },
  });
}

async function renderMilestones(): Promise<void> {
  const milestones = await getMilestones();
  const container = $('milestone-list');
  container.innerHTML = '';

  for (const m of milestones) {
    const item = document.createElement('div');
    item.className = `milestone-item${m.achieved ? ' achieved' : ''}`;
    item.innerHTML = `
      <span class="milestone-icon">${m.achieved ? '\u2705' : '\u23f3'}</span>
      <div class="milestone-info">
        <div class="milestone-title">${escapeHtml(m.title)}</div>
        <div class="milestone-desc">${escapeHtml(m.description)}</div>
      </div>
    `;
    container.appendChild(item);
  }
}

function escapeHtml(str: string): string {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

document.addEventListener('DOMContentLoaded', initApp);
