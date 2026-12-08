import { api } from '../api.js';
import { closeModal, escapeHtml, openModal, showToast, store } from '../store.js';

export function renderSettings(container, _navigateTo, rerender) {
  const s = store.settings;

  container.innerHTML = `
    <div class="page-hero">
      <div>
        <div class="hero-kicker">System Configuration</div>
        <h2 class="hero-title">SETTINGS</h2>
        <p class="hero-subtitle">Configure operator station metadata, serial communication defaults, and database maintenance.</p>
      </div>
    </div>

    <div class="devices-grid">
      <!-- Operator & Serial Settings -->
      <section class="card">
        <div class="card-header">
          <div class="card-title"><i data-lucide="sliders"></i><span>STATION &amp; SERIAL PREFERENCES</span></div>
        </div>
        <form id="settings-form" class="card-body">
          <div class="form-grid" style="grid-template-columns:1fr;">
            <div class="form-group">
              <label class="form-label" for="set-operator">Operator Name</label>
              <input id="set-operator" class="form-control" type="text" value="${escapeHtml(s.operator_name || 'Operator 01')}" />
            </div>
            <div class="form-group">
              <label class="form-label" for="set-station">Station ID</label>
              <input id="set-station" class="form-control mono" type="text" value="${escapeHtml(s.station_id || 'STN-IND-01')}" />
            </div>
            <div class="form-group">
              <label class="form-label" for="set-baud">ESP32 Serial Baud Rate</label>
              <select id="set-baud" class="form-control mono">
                <option value="9600" ${s.baud_rate === '9600' ? 'selected' : ''}>9600</option>
                <option value="115200" ${s.baud_rate === '115200' ? 'selected' : ''}>115200 (Default)</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="set-sound">Audible Detection Alert (Web Audio)</label>
              <select id="set-sound" class="form-control">
                <option value="true" ${s.sound_alerts === 'true' ? 'selected' : ''}>Enabled</option>
                <option value="false" ${s.sound_alerts === 'false' ? 'selected' : ''}>Muted</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="set-compact">Table Density</label>
              <select id="set-compact" class="form-control">
                <option value="false" ${s.compact_tables === 'false' ? 'selected' : ''}>Standard</option>
                <option value="true" ${s.compact_tables === 'true' ? 'selected' : ''}>Compact</option>
              </select>
            </div>
          </div>
          <div style="margin-top:18px;display:flex;justify-content:flex-end;">
            <button type="submit" class="btn btn-primary">
              <i data-lucide="save"></i> Save Preferences
            </button>
          </div>
        </form>
      </section>

      <!-- Database & Integration Architecture -->
      <section class="card">
        <div class="card-header">
          <div class="card-title"><i data-lucide="database"></i><span>DATABASE &amp; SYSTEM ARCHITECTURE</span></div>
        </div>
        <div class="card-body" style="display:flex;flex-direction:column;gap:16px;">
          <div class="kv-list">
            <div class="kv-row">
              <span class="kv-key">Storage Engine</span>
              <span class="kv-val mono">SQLite 3 (ewaste_tracker.db)</span>
            </div>
            <div class="kv-row">
              <span class="kv-key">Backend API</span>
              <span class="kv-val mono">Python 3.11 HTTP + JSON REST</span>
            </div>
            <div class="kv-row">
              <span class="kv-key">Hardware Protocol</span>
              <span class="kv-val">ESP32 USB Serial (Web Serial / PySerial)</span>
            </div>
            <div class="kv-row">
              <span class="kv-key">Classification Policy</span>
              <span class="kv-val">Manual Operator Entry (No AI/CV)</span>
            </div>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:10px;padding-top:12px;border-top:1px solid var(--border-subtle);">
            <button class="btn btn-secondary" id="set-restore-sample">
              <i data-lucide="rotate-ccw"></i> Restore Sample Data
            </button>
            <button class="btn btn-secondary" id="set-export-json">
              <i data-lucide="download"></i> Backup JSON
            </button>
            <button class="btn btn-danger" id="set-clear-all">
              <i data-lucide="trash-2"></i> Clear All Records
            </button>
          </div>
        </div>
      </section>
    </div>
  `;

  document.getElementById('settings-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const updated = {
      operator_name: document.getElementById('set-operator').value.trim() || 'Operator 01',
      station_id: document.getElementById('set-station').value.trim() || 'STN-IND-01',
      baud_rate: document.getElementById('set-baud').value,
      sound_alerts: document.getElementById('set-sound').value,
      compact_tables: document.getElementById('set-compact').value,
    };
    try {
      await api.saveSettings(updated);
      store.settings = { ...store.settings, ...updated };
      showToast('Settings saved to SQLite.', 'success');
      rerender();
    } catch (err) {
      showToast(`Failed to save settings: ${err.message}`, 'error');
    }
  });

  document.getElementById('set-restore-sample')?.addEventListener('click', async () => {
    try {
      await api.resetSampleData();
      store.inspections = await api.getInspections();
      showToast('Illustrative sample records restored.', 'success');
      rerender();
    } catch (err) {
      showToast(`Restore failed: ${err.message}`, 'error');
    }
  });

  document.getElementById('set-export-json')?.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(store.inspections, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ewaste_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('JSON database backup downloaded.', 'success');
  });

  document.getElementById('set-clear-all')?.addEventListener('click', () => {
    openModal({
      title: 'Clear All Inspection Records?',
      bodyHtml:
        '<p style="color:var(--text-muted);">This will permanently remove all inspection records (both sample and operator-entered) from the SQLite database.</p>',
      footerHtml: `
        <button class="btn btn-secondary" id="m-cancel-clear">Cancel</button>
        <button class="btn btn-danger" id="m-confirm-clear">Clear Database</button>
      `,
      onMount: () => {
        document.getElementById('m-cancel-clear')?.addEventListener('click', closeModal);
        document.getElementById('m-confirm-clear')?.addEventListener('click', async () => {
          try {
            await api.clearAllInspections();
            store.inspections = [];
            closeModal();
            showToast('All inspection records cleared.', 'info');
            rerender();
          } catch (err) {
            showToast(`Clear failed: ${err.message}`, 'error');
          }
        });
      },
    });
  });
}
