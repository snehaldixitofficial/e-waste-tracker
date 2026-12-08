import { DETECTION_STATES, escapeHtml, openModal, store } from '../store.js';

export function renderOverview(container, navigateTo) {
  const inspections = store.inspections;
  const total = inspections.length;
  const positive = inspections.filter((i) => i.detection_result === 'METAL_DETECTED').length;
  const negative = inspections.filter((i) => i.detection_result === 'NO_METAL_DETECTED').length;
  const rate = total > 0 ? ((positive / total) * 100).toFixed(1) : '0.0';
  const sampleCount = inspections.filter((i) => i.source === 'SAMPLE').length;

  const hw = store.hardware;
  const detState = DETECTION_STATES[hw.detectionState] || DETECTION_STATES.SENSOR_DISCONNECTED;
  const recent = inspections.slice(0, 6);
  const compactClass = store.settings.compact_tables === 'true' ? 'compact' : '';

  container.innerHTML = `
    <div class="page-hero">
      <div>
        <div class="hero-kicker">Industrial IoT Monitoring Console</div>
        <h2 class="hero-title">WELCOME TO E-WASTE TRACKER</h2>
        <p class="hero-subtitle">Monitor, inspect and manage electronic waste detection operations.</p>
      </div>
      <div class="hero-actions">
        <button class="btn btn-secondary" id="ov-go-live">
          <i data-lucide="radio"></i> Open Live Monitor
        </button>
        <button class="btn btn-primary" id="ov-add-btn">
          <i data-lucide="plus"></i> New Inspection
        </button>
      </div>
    </div>

    <!-- Four Primary Statistic Cards -->
    <section class="stats-grid" aria-label="Inspection Summary Metrics">
      <div class="stat-card">
        <div class="stat-top">
          <span class="stat-label">Total Batches Inspected</span>
          <div class="stat-icon cyan"><i data-lucide="layers"></i></div>
        </div>
        <div class="stat-value mono">${total}</div>
        <div class="stat-footer">
          <span>Logged waste batches</span>
          <span class="stat-delta">${sampleCount} sample · ${total - sampleCount} live</span>
        </div>
      </div>

      <div class="stat-card">
        <div class="stat-top">
          <span class="stat-label">Metal-Positive Batches</span>
          <div class="stat-icon red"><i data-lucide="alert-triangle"></i></div>
        </div>
        <div class="stat-value mono">${positive}</div>
        <div class="stat-footer">
          <span>Sensor triggered metal alert</span>
          <span class="stat-delta" style="color: var(--red);">Recovery stream</span>
        </div>
      </div>

      <div class="stat-card">
        <div class="stat-top">
          <span class="stat-label">Metal-Negative Batches</span>
          <div class="stat-icon emerald"><i data-lucide="check-circle-2"></i></div>
        </div>
        <div class="stat-value mono">${negative}</div>
        <div class="stat-footer">
          <span>Cleared non-metallic batches</span>
          <span class="stat-delta" style="color: var(--emerald);">Clean polymer/other</span>
        </div>
      </div>

      <div class="stat-card">
        <div class="stat-top">
          <span class="stat-label">Metal Detection Rate</span>
          <div class="stat-icon amber"><i data-lucide="activity"></i></div>
        </div>
        <div class="stat-value mono">${rate}%</div>
        <div class="stat-footer">
          <span>Positive / total inspected</span>
          <span class="stat-delta">${total > 0 ? 'Updated' : 'No records'}</span>
        </div>
      </div>
    </section>

    <!-- Live Detection Panel -->
    <section class="card live-panel-compact">
      <div class="card-header">
        <div class="card-title">
          <i data-lucide="radio"></i>
          <span>LIVE DETECTION PANEL</span>
        </div>
        <div style="display:flex;align-items:center;gap:10px;">
          <span class="status-pill pill-online"><span class="pill-dot"></span>SYSTEM STATUS: ONLINE</span>
          <button class="btn btn-secondary btn-sm" id="ov-live-detail-btn">
            Full Monitor <i data-lucide="arrow-right"></i>
          </button>
        </div>
      </div>
      <div class="card-body">
        <div class="live-status-banner">
          <div class="detection-readout state-${detState.key}">
            <div class="state-beacon">
              <i data-lucide="${detState.icon}"></i>
            </div>
            <div>
              <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.06em;color:var(--text-muted);margin-bottom:3px;">
                Current Detection ${hw.isPreviewMode ? '(UI Preview — Not Live Hardware)' : '(Physical ESP32 Sensor)'}
              </div>
              <div style="font-size:20px;font-weight:700;color:${detState.color};letter-spacing:0.02em;">
                ${detState.shortLabel}
              </div>
              <div style="font-size:12.5px;color:var(--text-muted);margin-top:3px;">
                ${detState.description}
              </div>
            </div>
          </div>

          <div class="detection-meta-grid">
            <div class="meta-tile">
              <div class="meta-tile-label">Sensor Connection</div>
              <div class="meta-tile-value" style="color:${hw.receiverConnected ? 'var(--emerald)' : 'var(--grey)'};">
                ${hw.receiverConnected ? `Connected (${escapeHtml(hw.serialPort)})` : 'Disconnected'}
              </div>
            </div>
            <div class="meta-tile">
              <div class="meta-tile-label">Last Detection Timestamp</div>
              <div class="meta-tile-value mono">${escapeHtml(hw.lastDetectionTime)}</div>
            </div>
            <div class="meta-tile">
              <div class="meta-tile-label">Latest Sensor Reading</div>
              <div class="meta-tile-value mono">${escapeHtml(hw.sensorValue)}</div>
            </div>
            <div class="meta-tile">
              <div class="meta-tile-label">Total Detection Events</div>
              <div class="meta-tile-value mono">${hw.eventCount}</div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Recent Inspections Table -->
    <section class="card">
      <div class="card-header">
        <div class="card-title">
          <i data-lucide="table-2"></i>
          <span>RECENT INSPECTIONS</span>
        </div>
        <button class="btn btn-secondary btn-sm" id="ov-view-all-btn">
          View All History <i data-lucide="arrow-right"></i>
        </button>
      </div>
      <div class="table-wrap">
        ${
          recent.length === 0
            ? `<div class="empty-state">
                <i data-lucide="inbox"></i>
                <p>No inspection records found. Add a new inspection or restore sample data in Settings.</p>
               </div>`
            : `<table class="${compactClass}">
                <thead>
                  <tr>
                    <th>Batch ID</th>
                    <th>Waste Description</th>
                    <th>Waste Category</th>
                    <th>Detection Result</th>
                    <th>Inspection Date</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  ${recent
                    .map((row) => {
                      const isMetal = row.detection_result === 'METAL_DETECTED';
                      const isSample = row.source === 'SAMPLE';
                      return `
                        <tr>
                          <td class="mono" style="font-weight:600;">
                            ${escapeHtml(row.batch_id)}
                            ${isSample ? '<span class="badge badge-sample" style="margin-left:6px;">SAMPLE</span>' : ''}
                          </td>
                          <td style="max-width:320px;">${escapeHtml(row.waste_description)}</td>
                          <td>${escapeHtml(row.waste_category)}</td>
                          <td>
                            <span class="badge ${isMetal ? 'badge-red' : 'badge-green'}">
                              ${isMetal ? 'METAL DETECTED' : 'NO METAL DETECTED'}
                            </span>
                          </td>
                          <td class="mono">${escapeHtml(row.inspection_date)}</td>
                          <td>
                            <button class="btn btn-secondary btn-sm ov-inspect-btn" data-id="${row.id}">
                              <i data-lucide="eye"></i> Inspect
                            </button>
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

  document.getElementById('ov-go-live')?.addEventListener('click', () => navigateTo('live-detection'));
  document.getElementById('ov-live-detail-btn')?.addEventListener('click', () => navigateTo('live-detection'));
  document.getElementById('ov-add-btn')?.addEventListener('click', () => navigateTo('add-inspection'));
  document.getElementById('ov-view-all-btn')?.addEventListener('click', () => navigateTo('history'));

  container.querySelectorAll('.ov-inspect-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.dataset.id);
      const item = store.inspections.find((r) => r.id === id);
      if (!item) return;
      const isMetal = item.detection_result === 'METAL_DETECTED';
      openModal({
        title: `Batch Details — ${item.batch_id}`,
        bodyHtml: `
          <div class="kv-list">
            <div class="kv-row"><span class="kv-key">Batch ID</span><span class="kv-val mono">${escapeHtml(item.batch_id)}</span></div>
            <div class="kv-row"><span class="kv-key">Record Origin</span><span class="kv-val">${item.source === 'SAMPLE' ? 'Illustrative Sample Data' : 'Operator / Hardware Entry'}</span></div>
            <div class="kv-row"><span class="kv-key">Waste Category</span><span class="kv-val">${escapeHtml(item.waste_category)}</span></div>
            <div class="kv-row"><span class="kv-key">Detection Result</span><span class="badge ${isMetal ? 'badge-red' : 'badge-green'}">${isMetal ? 'METAL DETECTED' : 'NO METAL DETECTED'}</span></div>
            <div class="kv-row"><span class="kv-key">Quantity / Weight</span><span class="kv-val">${escapeHtml(item.quantity_weight || '—')}</span></div>
            <div class="kv-row"><span class="kv-key">Date &amp; Time</span><span class="kv-val mono">${escapeHtml(item.inspection_date)} ${escapeHtml(item.inspection_time)}</span></div>
            <div class="kv-row"><span class="kv-key">Sensor Reading</span><span class="kv-val mono">${escapeHtml(item.sensor_reading || '—')}</span></div>
            <div class="kv-row" style="flex-direction:column;align-items:flex-start;gap:6px;">
              <span class="kv-key">Waste Description (Manual Entry)</span>
              <span class="kv-val">${escapeHtml(item.waste_description)}</span>
            </div>
            <div class="kv-row" style="flex-direction:column;align-items:flex-start;gap:6px;">
              <span class="kv-key">Additional Notes</span>
              <span class="kv-val" style="color:var(--text-muted);">${escapeHtml(item.notes || 'None')}</span>
            </div>
          </div>
        `,
        footerHtml: `<button class="btn btn-secondary" id="modal-ok-close">Close</button>`,
        onMount: () => {
          document.getElementById('modal-ok-close')?.addEventListener('click', () => {
            document.getElementById('modal-overlay').classList.add('hidden');
          });
        },
      });
    });
  });
}
