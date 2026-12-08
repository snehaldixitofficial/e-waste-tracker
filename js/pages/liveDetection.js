import { api } from '../api.js';
import { DETECTION_STATES, escapeHtml, playAlertTone, showToast, store } from '../store.js';

export function renderLiveDetection(container, navigateTo, rerender) {
  const hw = store.hardware;
  const detState = DETECTION_STATES[hw.detectionState] || DETECTION_STATES.SENSOR_DISCONNECTED;
  const isMonitoring = hw.receiverConnected || hw.isPreviewMode;

  container.innerHTML = `
    <div class="page-hero">
      <div>
        <div class="hero-kicker">Real-Time Physical Sensor Feed</div>
        <h2 class="hero-title">LIVE DETECTION MONITOR</h2>
        <p class="hero-subtitle">
          Detection results are received directly from the physical ESP32 metal detector hardware (no AI or camera classification).
        </p>
      </div>
      <div class="hero-actions">
        <button class="btn btn-secondary" id="ld-devices-btn">
          <i data-lucide="cpu"></i> Device Management
        </button>
        <button class="btn btn-primary" id="ld-record-btn">
          <i data-lucide="clipboard-plus"></i> Log Batch from Result
        </button>
      </div>
    </div>

    <!-- Honest Hardware Disclaimer / Exhibition UI State Preview -->
    ${
      !hw.receiverConnected
        ? `
      <div class="preview-toolbar">
        <div style="display:flex;align-items:center;gap:10px;">
          <span class="badge badge-grey">HARDWARE DISCONNECTED</span>
          <span style="font-size:12.5px;color:var(--text-muted);">
            Connect your ESP32 Receiver in Device Management for live sensor frames, or preview UI states below:
          </span>
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <button class="btn btn-secondary btn-sm preview-state-btn" data-state="WAITING_FOR_WASTE">Waiting</button>
          <button class="btn btn-emerald btn-sm preview-state-btn" data-state="NO_METAL_DETECTED">No Metal</button>
          <button class="btn btn-danger btn-sm preview-state-btn" data-state="METAL_DETECTED">Metal Detected</button>
          <button class="btn btn-secondary btn-sm preview-state-btn" data-state="SENSOR_DISCONNECTED">Reset Disconnected</button>
        </div>
      </div>
    `
        : ''
    }

    <!-- Central Detection Status Panel -->
    <section class="live-hero-card state-${detState.key}">
      <div style="display:flex;justify-content:center;gap:10px;margin-bottom:18px;flex-wrap:wrap;">
        <span class="badge ${detState.badgeClass}">
          ${hw.receiverConnected ? 'LIVE HARDWARE SIGNAL' : hw.isPreviewMode ? 'UI PREVIEW (NO HARDWARE)' : 'NO HARDWARE SIGNAL'}
        </span>
        <span class="badge badge-cyan">
          ${isMonitoring && detState.key !== 'SENSOR_DISCONNECTED' ? 'SCANNING ACTIVE' : 'MONITORING IDLE'}
        </span>
      </div>

      <div class="scan-ring ${isMonitoring && detState.key !== 'SENSOR_DISCONNECTED' ? 'scanning' : ''}"
           style="background:${detState.color}1F; color:${detState.color}; border:1px solid ${detState.color}55;">
        <i data-lucide="${detState.icon}"></i>
      </div>

      <h3 class="live-state-heading" style="color:${detState.color};">${detState.label}</h3>
      <p class="live-state-sub">${detState.description}</p>

      <div class="stats-grid" style="margin-bottom:0;text-align:left;">
        <div class="meta-tile">
          <div class="meta-tile-label">Hardware Connection</div>
          <div class="meta-tile-value" style="color:${hw.receiverConnected ? 'var(--emerald)' : 'var(--grey)'};">
            ${hw.receiverConnected ? `USB Connected (${escapeHtml(hw.serialPort)})` : 'Disconnected'}
          </div>
        </div>
        <div class="meta-tile">
          <div class="meta-tile-label">Last Sensor Message</div>
          <div class="meta-tile-value mono">${escapeHtml(hw.lastMessage)}</div>
        </div>
        <div class="meta-tile">
          <div class="meta-tile-label">Latest Detection Timestamp</div>
          <div class="meta-tile-value mono">${escapeHtml(hw.lastDetectionTime)}</div>
        </div>
        <div class="meta-tile">
          <div class="meta-tile-label">Detection Event Counter</div>
          <div class="meta-tile-value mono">${hw.eventCount} events</div>
        </div>
      </div>
    </section>

    <!-- Recent Detection Event Timeline -->
    <section class="card">
      <div class="card-header">
        <div class="card-title">
          <i data-lucide="history"></i>
          <span>RECENT DETECTION EVENT TIMELINE</span>
        </div>
        <span class="form-hint">Physical sensor &amp; preview events</span>
      </div>
      <div class="table-wrap">
        ${
          store.events.length === 0
            ? `<div class="empty-state">
                <i data-lucide="radio"></i>
                <p>No live detection events recorded yet. Connect the ESP32 Receiver to stream sensor events.</p>
               </div>`
            : `<table>
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>State</th>
                    <th>Raw Sensor Message</th>
                    <th>Sensor Value</th>
                    <th>Origin</th>
                  </tr>
                </thead>
                <tbody>
                  ${store.events
                    .slice(0, 15)
                    .map((ev) => {
                      const st = DETECTION_STATES[ev.state] || DETECTION_STATES.WAITING_FOR_WASTE;
                      return `
                        <tr>
                          <td class="mono">${escapeHtml(ev.timestamp)}</td>
                          <td><span class="badge ${st.badgeClass}">${st.shortLabel}</span></td>
                          <td class="mono">${escapeHtml(ev.raw_message || '—')}</td>
                          <td class="mono">${escapeHtml(ev.sensor_value || '—')}</td>
                          <td>
                            <span class="badge ${ev.source === 'HARDWARE' ? 'badge-cyan' : 'badge-sample'}">
                              ${escapeHtml(ev.source)}
                            </span>
                          </td>
                        </tr>
                      `;
                    })
                    .join('')}
                </tbody>
              </table>`
        }
      </div>
    </section>
  `;

  document.getElementById('ld-devices-btn')?.addEventListener('click', () => navigateTo('devices'));
  document.getElementById('ld-record-btn')?.addEventListener('click', () => navigateTo('add-inspection'));

  container.querySelectorAll('.preview-state-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const targetState = btn.dataset.state;
      const now = new Date().toLocaleTimeString('en-GB', { hour12: false });
      const dateStr = new Date().toISOString().slice(0, 10);

      if (targetState === 'SENSOR_DISCONNECTED') {
        store.hardware.detectionState = 'SENSOR_DISCONNECTED';
        store.hardware.isPreviewMode = false;
        store.hardware.lastMessage = 'No serial frames received';
        store.hardware.sensorValue = '—';
        showToast('Preview reset to honest Sensor Disconnected state.', 'info');
        rerender();
        return;
      }

      store.hardware.isPreviewMode = true;
      store.hardware.detectionState = targetState;
      store.hardware.lastDetectionTime = now;
      store.hardware.eventCount += 1;

      const sampleVal =
        targetState === 'METAL_DETECTED' ? '854' : targetState === 'NO_METAL_DETECTED' ? '014' : '000';
      const rawMsg = `[PREVIEW] ${targetState} VAL:${sampleVal}`;
      store.hardware.lastMessage = rawMsg;
      store.hardware.sensorValue = sampleVal;

      if (targetState === 'METAL_DETECTED') playAlertTone(true);
      if (targetState === 'NO_METAL_DETECTED') playAlertTone(false);

      try {
        const saved = await api.postEvent({
          state: targetState,
          raw_message: rawMsg,
          sensor_value: sampleVal,
          timestamp: `${dateStr} ${now}`,
          source: 'PREVIEW',
        });
        store.events.unshift(saved);
      } catch {
        // Non-blocking if offline
      }

      rerender();
    });
  });
}
