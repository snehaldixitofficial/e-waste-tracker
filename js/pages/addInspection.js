import { api } from '../api.js';
import {
  WASTE_CATEGORIES,
  escapeHtml,
  generateNextBatchId,
  showToast,
  store,
} from '../store.js';

export function renderAddInspection(container, navigateTo, rerender) {
  const now = new Date();
  const dateVal = now.toISOString().slice(0, 10);
  const timeVal = now.toLocaleTimeString('en-GB', { hour12: false });
  const batchId = generateNextBatchId(store.inspections);

  const hw = store.hardware;
  const hwHasResult =
    hw.detectionState === 'METAL_DETECTED' || hw.detectionState === 'NO_METAL_DETECTED';
  const autoResult = hwHasResult ? hw.detectionState : '';

  container.innerHTML = `
    <div class="page-hero">
      <div>
        <div class="hero-kicker">Manual Operator Entry + Hardware Sensor</div>
        <h2 class="hero-title">ADD INSPECTION RECORD</h2>
        <p class="hero-subtitle">
          Enter waste description and category manually. Metal detection results are populated from the ESP32 sensor.
        </p>
      </div>
      <div class="hero-actions">
        <button class="btn btn-secondary" id="ai-history-btn">
          <i data-lucide="database"></i> View History
        </button>
      </div>
    </div>

    <div id="ai-success-banner" class="card hidden" style="margin-bottom:20px;border-color:rgba(16,185,129,0.45);background:rgba(16,185,129,0.08);">
      <div class="card-body" style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
        <div style="display:flex;align-items:center;gap:10px;color:var(--emerald);">
          <i data-lucide="check-circle-2"></i>
          <span id="ai-success-text" style="font-weight:600;">Inspection saved to database.</span>
        </div>
        <button class="btn btn-secondary btn-sm" id="ai-banner-history">Open Inspection History</button>
      </div>
    </div>

    <section class="card">
      <div class="card-header">
        <div class="card-title">
          <i data-lucide="clipboard-plus"></i>
          <span>BATCH INSPECTION FORM</span>
        </div>
        <span class="badge ${hw.receiverConnected ? 'badge-green' : 'badge-grey'}">
          ${hw.receiverConnected ? 'ESP32 Sensor Linked' : 'ESP32 Disconnected'}
        </span>
      </div>

      <form id="inspection-form" class="card-body" novalidate>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label" for="f-batch-id">
              <span>Batch ID</span>
              <span class="form-hint">Auto-generated</span>
            </label>
            <input id="f-batch-id" class="form-control mono" type="text" value="${escapeHtml(batchId)}" readonly />
          </div>

          <div class="form-group">
            <label class="form-label" for="f-category">
              <span>Waste Category *</span>
              <span class="form-hint">Operator selection</span>
            </label>
            <select id="f-category" class="form-control" required>
              <option value="">— Select Waste Category —</option>
              ${WASTE_CATEGORIES.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('')}
            </select>
            <span class="field-error hidden" id="err-category">Please select a waste category.</span>
          </div>

          <div class="form-group full-width">
            <label class="form-label" for="f-description">
              <span>Waste Description *</span>
              <span class="form-hint">Manual text entry (no AI auto-classification)</span>
            </label>
            <input
              id="f-description"
              class="form-control"
              type="text"
              placeholder="e.g., Damaged desktop power supply PCB with copper inductors"
              required
            />
            <span class="field-error hidden" id="err-description">Waste description is required.</span>
          </div>

          <div class="form-group">
            <label class="form-label" for="f-result">
              <span>Metal Detection Result *</span>
              <span class="form-hint">${
                hwHasResult
                  ? hw.receiverConnected
                    ? 'Auto-populated from ESP32'
                    : 'Auto-populated from UI Preview'
                  : 'Sensor idle/disconnected'
              }</span>
            </label>
            <select id="f-result" class="form-control" required>
              <option value="">— Select / Await Sensor Result —</option>
              <option value="METAL_DETECTED" ${autoResult === 'METAL_DETECTED' ? 'selected' : ''}>
                METAL DETECTED
              </option>
              <option value="NO_METAL_DETECTED" ${autoResult === 'NO_METAL_DETECTED' ? 'selected' : ''}>
                NO METAL DETECTED
              </option>
            </select>
            <span class="field-error hidden" id="err-result">Please confirm the metal detection result.</span>
          </div>

          <div class="form-group">
            <label class="form-label" for="f-weight">
              <span>Quantity / Weight</span>
              <span class="form-hint">Optional manual input</span>
            </label>
            <input
              id="f-weight"
              class="form-control"
              type="text"
              placeholder="e.g., 2.5 kg or 4 units"
            />
          </div>

          <div class="form-group">
            <label class="form-label" for="f-date">
              <span>Inspection Date</span>
              <span class="form-hint">Auto-populated</span>
            </label>
            <input id="f-date" class="form-control mono" type="date" value="${dateVal}" readonly />
          </div>

          <div class="form-group">
            <label class="form-label" for="f-time">
              <span>Inspection Time</span>
              <span class="form-hint">Auto-populated</span>
            </label>
            <input id="f-time" class="form-control mono" type="text" value="${timeVal}" readonly />
          </div>

          <div class="form-group full-width">
            <label class="form-label" for="f-notes">
              <span>Additional Notes</span>
              <span class="form-hint">Optional operator remarks</span>
            </label>
            <textarea
              id="f-notes"
              class="form-control"
              rows="3"
              placeholder="Enter any handling observations, sorting bin assignment, or physical condition notes..."
            ></textarea>
          </div>
        </div>

        <div style="display:flex;align-items:center;justify-content:flex-end;gap:12px;margin-top:22px;padding-top:18px;border-top:1px solid var(--border-subtle);">
          <button type="button" class="btn btn-secondary" id="ai-clear-btn">
            <i data-lucide="rotate-ccw"></i> Clear Form
          </button>
          <button type="submit" class="btn btn-primary" id="ai-save-btn">
            <i data-lucide="save"></i> Save Inspection
          </button>
        </div>
      </form>
    </section>
  `;

  document.getElementById('ai-history-btn')?.addEventListener('click', () => navigateTo('history'));
  document.getElementById('ai-banner-history')?.addEventListener('click', () => navigateTo('history'));

  const form = document.getElementById('inspection-form');
  const descEl = document.getElementById('f-description');
  const catEl = document.getElementById('f-category');
  const resEl = document.getElementById('f-result');
  const weightEl = document.getElementById('f-weight');
  const notesEl = document.getElementById('f-notes');

  document.getElementById('ai-clear-btn')?.addEventListener('click', () => {
    descEl.value = '';
    catEl.value = '';
    resEl.value = autoResult || '';
    weightEl.value = '';
    notesEl.value = '';
    container.querySelectorAll('.is-invalid').forEach((el) => el.classList.remove('is-invalid'));
    container.querySelectorAll('.field-error').forEach((el) => el.classList.add('hidden'));
    showToast('Form cleared.', 'info');
  });

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    let valid = true;

    const clearErr = (input, errId) => {
      input.classList.remove('is-invalid');
      document.getElementById(errId)?.classList.add('hidden');
    };
    const setErr = (input, errId) => {
      input.classList.add('is-invalid');
      document.getElementById(errId)?.classList.remove('hidden');
      valid = false;
    };

    clearErr(descEl, 'err-description');
    clearErr(catEl, 'err-category');
    clearErr(resEl, 'err-result');

    if (!catEl.value.trim()) setErr(catEl, 'err-category');
    if (!descEl.value.trim()) setErr(descEl, 'err-description');
    if (!resEl.value.trim()) setErr(resEl, 'err-result');

    if (!valid) {
      showToast('Please complete all required fields.', 'error');
      return;
    }

    const saveBtn = document.getElementById('ai-save-btn');
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';

    try {
      const payload = {
        batch_id: document.getElementById('f-batch-id').value.trim(),
        waste_description: descEl.value.trim(),
        waste_category: catEl.value.trim(),
        detection_result: resEl.value.trim(),
        quantity_weight: weightEl.value.trim(),
        inspection_date: document.getElementById('f-date').value,
        inspection_time: document.getElementById('f-time').value,
        notes: notesEl.value.trim(),
        source: hw.receiverConnected ? 'HARDWARE' : 'OPERATOR',
        sensor_reading: hw.receiverConnected ? hw.sensorValue : '',
      };

      const created = await api.createInspection(payload);
      store.inspections.unshift(created);
      showToast(`Batch ${created.batch_id} saved successfully.`, 'success');

      rerender();
      const banner = document.getElementById('ai-success-banner');
      const bannerText = document.getElementById('ai-success-text');
      if (banner && bannerText) {
        bannerText.textContent = `Batch ${created.batch_id} saved to SQLite database.`;
        banner.classList.remove('hidden');
      }
    } catch (err) {
      showToast(`Failed to save inspection: ${err.message}`, 'error');
      saveBtn.disabled = false;
      saveBtn.innerHTML = '<i data-lucide="save"></i> Save Inspection';
      if (window.lucide) window.lucide.createIcons();
    }
  });
}
