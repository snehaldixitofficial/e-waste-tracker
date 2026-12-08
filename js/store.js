export const WASTE_CATEGORIES = [
  'Circuit Boards',
  'Cables & Wires',
  'Batteries',
  'Chargers & Adapters',
  'Computer Components',
  'Mobile Phone Components',
  'Electronic Accessories',
  'Mixed E-Waste',
  'Other',
];

export const DETECTION_STATES = {
  METAL_DETECTED: {
    key: 'METAL_DETECTED',
    label: 'METAL DETECTED!',
    shortLabel: 'METAL DETECTED',
    badgeClass: 'badge-red',
    dotClass: 'dot-red',
    color: '#EF4444',
    icon: 'alert-octagon',
    description: 'Physical inductive/metal sensor triggered. Ferrous or non-ferrous metal present in batch.',
  },
  NO_METAL_DETECTED: {
    key: 'NO_METAL_DETECTED',
    label: 'NO METAL DETECTED',
    shortLabel: 'NO METAL DETECTED',
    badgeClass: 'badge-green',
    dotClass: 'dot-green',
    color: '#10B981',
    icon: 'shield-check',
    description: 'Physical sensor cleared. No metallic signature detected in the inspected item.',
  },
  WAITING_FOR_WASTE: {
    key: 'WAITING_FOR_WASTE',
    label: 'WAITING FOR WASTE',
    shortLabel: 'WAITING FOR WASTE',
    badgeClass: 'badge-amber',
    dotClass: 'dot-amber',
    color: '#F59E0B',
    icon: 'scan-line',
    description: 'ESP32 sensor active and calibrated. Place electronic waste item onto the detection zone.',
  },
  SENSOR_DISCONNECTED: {
    key: 'SENSOR_DISCONNECTED',
    label: 'SENSOR DISCONNECTED',
    shortLabel: 'SENSOR DISCONNECTED',
    badgeClass: 'badge-grey',
    dotClass: 'dot-grey',
    color: '#94A3B8',
    icon: 'plug-zap',
    description: 'No physical ESP32 Receiver detected on USB serial. Connect hardware in Device Management.',
  },
};

export const store = {
  currentPage: 'overview',
  inspections: [],
  events: [],
  logs: [],
  ports: [],
  selectedPort: '',
  settings: {
    operator_name: 'Operator 01',
    station_id: 'STN-IND-01',
    baud_rate: '115200',
    sound_alerts: 'true',
    compact_tables: 'false',
    auto_populate_detection: 'true',
  },
  hardware: {
    receiverConnected: false,
    transmitterConnected: false,
    serialPort: 'None',
    commStatus: 'Idle / Disconnected',
    lastHeartbeat: '—',
    lastMessage: 'No serial frames received',
    sensorValue: '—',
    detectionState: 'SENSOR_DISCONNECTED',
    lastDetectionTime: '—',
    eventCount: 0,
    isPreviewMode: false, // Explicitly tracks if user is previewing UI states without hardware
  },
  historyFilters: {
    search: '',
    dateFrom: '',
    dateTo: '',
    result: 'ALL',
    category: 'ALL',
    sortBy: 'date_desc',
    page: 1,
    pageSize: 8,
  },
};

export function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<span>${escapeHtml(message)}</span>`;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.2s ease';
    setTimeout(() => el.remove(), 220);
  }, 3600);
}

export function openModal({ title, bodyHtml, footerHtml = '', onMount = null }) {
  const overlay = document.getElementById('modal-overlay');
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').innerHTML = bodyHtml;
  document.getElementById('modal-footer').innerHTML = footerHtml;
  overlay.classList.remove('hidden');
  if (window.lucide) window.lucide.createIcons();
  if (onMount) onMount();
}

export function closeModal() {
  document.getElementById('modal-overlay').classList.add('hidden');
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function generateNextBatchId(inspections) {
  const year = new Date().getFullYear();
  let maxNum = 0;
  for (const item of inspections) {
    const match = String(item.batch_id || '').match(/EW-\d{4}-(\d+)/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `EW-${year}-${String(maxNum + 1).padStart(3, '0')}`;
}

export function playAlertTone(isMetal) {
  if (store.settings.sound_alerts !== 'true') return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isMetal ? 'square' : 'sine';
    osc.frequency.value = isMetal ? 780 : 520;
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (isMetal ? 0.28 : 0.14));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (isMetal ? 0.3 : 0.15));
  } catch {
    // Ignore audio context restrictions
  }
}
