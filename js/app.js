import { api } from './api.js';
import { renderAddInspection } from './pages/addInspection.js';
import { renderAnalytics } from './pages/analytics.js';
import { renderDevices } from './pages/devices.js';
import { renderHistory } from './pages/history.js';
import { renderLiveDetection } from './pages/liveDetection.js';
import { renderOverview } from './pages/overview.js';
import { renderSettings } from './pages/settings.js';
import { DETECTION_STATES, closeModal, showToast, store } from './store.js';

const PAGE_TITLES = {
  overview: 'Overview',
  'live-detection': 'Live Detection',
  'add-inspection': 'Add Inspection',
  history: 'Inspection History',
  analytics: 'Analytics & Reports',
  devices: 'Device Management',
  settings: 'Settings',
};

const PAGE_RENDERERS = {
  overview: renderOverview,
  'live-detection': renderLiveDetection,
  'add-inspection': renderAddInspection,
  history: renderHistory,
  analytics: renderAnalytics,
  devices: renderDevices,
  settings: renderSettings,
};

function navigateTo(pageKey) {
  if (!PAGE_RENDERERS[pageKey]) pageKey = 'overview';
  store.currentPage = pageKey;

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.page === pageKey);
  });

  document.getElementById('topbar-title').textContent = PAGE_TITLES[pageKey] || 'Overview';

  // Close mobile sidebar if open
  document.getElementById('sidebar')?.classList.remove('open');
  document.getElementById('sidebar-backdrop')?.classList.add('hidden');

  renderCurrentPage();
}

function renderCurrentPage() {
  const container = document.getElementById('page-content');
  if (!container) return;
  syncShellIndicators();
  const renderer = PAGE_RENDERERS[store.currentPage] || renderOverview;
  renderer(container, navigateTo, renderCurrentPage);
  if (window.lucide) {
    window.lucide.createIcons();
  }
}

function syncShellIndicators() {
  const hw = store.hardware;
  const det = DETECTION_STATES[hw.detectionState] || DETECTION_STATES.SENSOR_DISCONNECTED;

  // Sidebar live dot
  const dot = document.getElementById('nav-live-dot');
  if (dot) {
    dot.className = `nav-dot ${det.dotClass}`;
  }

  // Sidebar bottom hardware status
  const sbHw = document.getElementById('sidebar-hw-status');
  if (sbHw) {
    sbHw.className = `status-pill ${hw.receiverConnected ? 'pill-online' : 'pill-disconnected'}`;
    sbHw.innerHTML = `<span class="pill-dot"></span>${hw.receiverConnected ? 'Connected' : 'Disconnected'}`;
  }

  // Topbar hardware badge
  const tbBadge = document.getElementById('topbar-hw-badge');
  const tbText = document.getElementById('topbar-hw-text');
  if (tbBadge && tbText) {
    tbBadge.className = `hw-badge ${hw.receiverConnected ? 'connected' : 'disconnected'}`;
    tbText.textContent = hw.receiverConnected ? `ESP32: ${hw.serialPort}` : 'ESP32: Disconnected';
  }

  // Operator metadata
  const opName = document.getElementById('topbar-operator-name');
  const stId = document.getElementById('topbar-station-id');
  if (opName) opName.textContent = store.settings.operator_name || 'Operator 01';
  if (stId) stId.textContent = store.settings.station_id || 'STN-IND-01';
}

function startClock() {
  const tick = () => {
    const el = document.getElementById('live-clock');
    if (el) {
      const now = new Date();
      el.textContent = now.toLocaleString('en-GB', {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      });
    }
  };
  tick();
  setInterval(tick, 1000);
}

async function bootstrap() {
  // Bind navigation
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => navigateTo(btn.dataset.page));
  });

  document.getElementById('topbar-hw-badge')?.addEventListener('click', () => navigateTo('devices'));

  // Mobile menu
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  document.getElementById('mobile-menu-btn')?.addEventListener('click', () => {
    sidebar?.classList.toggle('open');
    backdrop?.classList.toggle('hidden');
  });
  backdrop?.addEventListener('click', () => {
    sidebar?.classList.remove('open');
    backdrop?.classList.add('hidden');
  });

  // Modal close
  document.getElementById('modal-close-btn')?.addEventListener('click', closeModal);
  document.getElementById('modal-overlay')?.addEventListener('click', (e) => {
    if (e.target.id === 'modal-overlay') closeModal();
  });

  startClock();

  // Initial loading state
  const container = document.getElementById('page-content');
  if (container) {
    container.innerHTML = `<div class="empty-state"><p>Loading SQLite inspection records...</p></div>`;
  }

  try {
    const [inspections, events, logs, settings, ports] = await Promise.all([
      api.getInspections(),
      api.getEvents(),
      api.getLogs(),
      api.getSettings(),
      api.getPorts(),
    ]);
    store.inspections = inspections;
    store.events = events;
    store.logs = logs;
    store.settings = { ...store.settings, ...settings };
    store.ports = ports;
  } catch (err) {
    showToast(`Backend connection notice: ${err.message}. Run 'python server.py' for SQLite persistence.`, 'error');
  }

  navigateTo('overview');
}

document.addEventListener('DOMContentLoaded', bootstrap);
