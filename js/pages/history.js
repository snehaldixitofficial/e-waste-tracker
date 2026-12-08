import { api } from '../api.js';
import {
  WASTE_CATEGORIES,
  closeModal,
  escapeHtml,
  openModal,
  showToast,
  store,
} from '../store.js';

export function renderHistory(container, navigateTo, rerender) {
  const f = store.historyFilters;

  // Apply filtering
  let filtered = store.inspections.filter((item) => {
    const q = f.search.trim().toLowerCase();
    if (q) {
      const hay = `${item.batch_id} ${item.waste_description} ${item.waste_category} ${item.notes || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (f.dateFrom && item.inspection_date < f.dateFrom) return false;
    if (f.dateTo && item.inspection_date > f.dateTo) return false;
    if (f.result !== 'ALL' && item.detection_result !== f.result) return false;
    if (f.category !== 'ALL' && item.waste_category !== f.category) return false;
    return true;
  });

  // Apply sorting
  filtered = [...filtered].sort((a, b) => {
    switch (f.sortBy) {
      case 'date_asc':
        return `${a.inspection_date} ${a.inspection_time}`.localeCompare(`${b.inspection_date} ${b.inspection_time}`);
      case 'batch_asc':
        return a.batch_id.localeCompare(b.batch_id);
      case 'category_asc':
        return a.waste_category.localeCompare(b.waste_category);
      case 'result':
        return a.detection_result.localeCompare(b.detection_result);
      case 'date_desc':
      default:
        return `${b.inspection_date} ${b.inspection_time}`.localeCompare(`${a.inspection_date} ${a.inspection_time}`);
    }
  });

  const totalItems = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / f.pageSize));
  if (f.page > totalPages) f.page = totalPages;
  const startIdx = (f.page - 1) * f.pageSize;
  const pageRows = filtered.slice(startIdx, startIdx + f.pageSize);
  const compactClass = store.settings.compact_tables === 'true' ? 'compact' : '';

  container.innerHTML = `
    <div class="page-hero">
      <div>
        <div class="hero-kicker">SQLite Inspection Database</div>
        <h2 class="hero-title">INSPECTION HISTORY</h2>
        <p class="hero-subtitle">Search, filter, inspect, edit, and manage all recorded e-waste inspection batches.</p>
      </div>
      <div class="hero-actions">
        <button class="btn btn-secondary" id="hist-reset-filters">
          <i data-lucide="filter-x"></i> Reset Filters
        </button>
        <button class="btn btn-primary" id="hist-add-btn">
          <i data-lucide="plus"></i> Add Inspection
        </button>
      </div>
    </div>

    <!-- Filter & Search Controls -->
    <section class="card" style="margin-bottom:20px;">
      <div class="card-body">
        <div class="filter-bar">
          <div class="form-group">
            <label class="form-label" for="hf-search">Search</label>
            <input id="hf-search" class="form-control" type="text" placeholder="Batch ID, description, notes..." value="${escapeHtml(f.search)}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="hf-from">Date From</label>
            <input id="hf-from" class="form-control mono" type="date" value="${escapeHtml(f.dateFrom)}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="hf-to">Date To</label>
            <input id="hf-to" class="form-control mono" type="date" value="${escapeHtml(f.dateTo)}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="hf-result">Detection Result</label>
            <select id="hf-result" class="form-control">
              <option value="ALL" ${f.result === 'ALL' ? 'selected' : ''}>All Results</option>
              <option value="METAL_DETECTED" ${f.result === 'METAL_DETECTED' ? 'selected' : ''}>Metal Detected</option>
              <option value="NO_METAL_DETECTED" ${f.result === 'NO_METAL_DETECTED' ? 'selected' : ''}>No Metal Detected</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="hf-category">Waste Category</label>
            <select id="hf-category" class="form-control">
              <option value="ALL" ${f.category === 'ALL' ? 'selected' : ''}>All Categories</option>
              ${WASTE_CATEGORIES.map(
                (c) => `<option value="${escapeHtml(c)}" ${f.category === c ? 'selected' : ''}>${escapeHtml(c)}</option>`
              ).join('')}
            </select>
          </div>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
          <span style="font-size:12.5px;color:var(--text-muted);">
            Showing <strong style="color:var(--white);">${pageRows.length}</strong> of <strong style="color:var(--white);">${totalItems}</strong> matching batches
          </span>
          <div style="display:flex;align-items:center;gap:8px;">
            <label for="hf-sort" style="font-size:12px;color:var(--text-muted);">Sort by:</label>
            <select id="hf-sort" class="form-control" style="width:auto;padding:6px 10px;font-size:12.5px;">
              <option value="date_desc" ${f.sortBy === 'date_desc' ? 'selected' : ''}>Newest First</option>
              <option value="date_asc" ${f.sortBy === 'date_asc' ? 'selected' : ''}>Oldest First</option>
              <option value="batch_asc" ${f.sortBy === 'batch_asc' ? 'selected' : ''}>Batch ID (A–Z)</option>
              <option value="category_asc" ${f.sortBy === 'category_asc' ? 'selected' : ''}>Category (A–Z)</option>
              <option value="result" ${f.sortBy === 'result' ? 'selected' : ''}>Detection Result</option>
            </select>
          </div>
        </div>
      </div>
    </section>

    <!-- Data Table -->
    <section class="card">
      <div class="table-wrap">
        ${
          pageRows.length === 0
            ? `<div class="empty-state">
                <i data-lucide="search-x"></i>
                <p>No inspection records match your current filters.</p>
               </div>`
            : `<table class="${compactClass}">
                <thead>
                  <tr>
                    <th>Batch ID</th>
                    <th>Waste Description</th>
                    <th>Category</th>
                    <th>Metal Detection Result</th>
                    <th>Weight / Qty</th>
                    <th>Date</th>
                    <th>Time</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${pageRows
                    .map((row) => {
                      const isMetal = row.detection_result === 'METAL_DETECTED';
                      const isSample = row.source === 'SAMPLE';
                      return `
                        <tr>
                          <td class="mono" style="font-weight:600;white-space:nowrap;">
                            ${escapeHtml(row.batch_id)}
                            ${isSample ? '<span class="badge badge-sample" style="margin-left:5px;">SAMPLE</span>' : ''}
                          </td>
                          <td style="max-width:280px;">${escapeHtml(row.waste_description)}</td>
                          <td>${escapeHtml(row.waste_category)}</td>
                          <td>
                            <span class="badge ${isMetal ? 'badge-red' : 'badge-green'}">
                              ${isMetal ? 'METAL DETECTED' : 'NO METAL DETECTED'}
                            </span>
                          </td>
                          <td>${escapeHtml(row.quantity_weight || '—')}</td>
                          <td class="mono">${escapeHtml(row.inspection_date)}</td>
                          <td class="mono">${escapeHtml(row.inspection_time)}</td>
                          <td>
                            <div class="table-actions">
                              <button class="icon-btn hist-view" data-id="${row.id}" title="View details">
                                <i data-lucide="eye"></i>
                              </button>
                              <button class="icon-btn hist-edit" data-id="${row.id}" title="Edit record">
                                <i data-lucide="pencil"></i>
                              </button>
                              <button class="icon-btn hist-del" data-id="${row.id}" title="Delete record" style="color:var(--red);">
                                <i data-lucide="trash-2"></i>
                              </button>
                            </div>
                          </td>
                        </tr>
                      `;
                    })
                    .join('')}
                </tbody>
              </table>`
        }
      </div>

      <!-- Pagination -->
      <div class="pagination-bar">
        <span style="font-size:12.5px;color:var(--text-muted);">
          Page <strong style="color:var(--white);">${f.page}</strong> of ${totalPages}
        </span>
        <div style="display:flex;align-items:center;gap:8px;">
          <button class="btn btn-secondary btn-sm" id="pg-prev" ${f.page <= 1 ? 'disabled' : ''}>
            <i data-lucide="chevron-left"></i> Prev
          </button>
          <button class="btn btn-secondary btn-sm" id="pg-next" ${f.page >= totalPages ? 'disabled' : ''}>
            Next <i data-lucide="chevron-right"></i>
          </button>
        </div>
      </div>
    </section>
  `;

  document.getElementById('hist-add-btn')?.addEventListener('click', () => navigateTo('add-inspection'));
  document.getElementById('hist-reset-filters')?.addEventListener('click', () => {
    store.historyFilters = {
      search: '',
      dateFrom: '',
      dateTo: '',
      result: 'ALL',
      category: 'ALL',
      sortBy: 'date_desc',
      page: 1,
      pageSize: 8,
    };
    rerender();
  });

  const bindFilter = (id, key) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener(el.tagName === 'INPUT' && el.type === 'text' ? 'input' : 'change', () => {
      store.historyFilters[key] = el.value;
      store.historyFilters.page = 1;
      rerender();
    });
  };

  bindFilter('hf-search', 'search');
  bindFilter('hf-from', 'dateFrom');
  bindFilter('hf-to', 'dateTo');
  bindFilter('hf-result', 'result');
  bindFilter('hf-category', 'category');
  bindFilter('hf-sort', 'sortBy');

  document.getElementById('pg-prev')?.addEventListener('click', () => {
    if (f.page > 1) {
      f.page -= 1;
      rerender();
    }
  });
  document.getElementById('pg-next')?.addEventListener('click', () => {
    if (f.page < totalPages) {
      f.page += 1;
      rerender();
    }
  });

  // View Details Modal
  container.querySelectorAll('.hist-view').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = store.inspections.find((r) => r.id === Number(btn.dataset.id));
      if (!item) return;
      const isMetal = item.detection_result === 'METAL_DETECTED';
      openModal({
        title: `Inspection Record — ${item.batch_id}`,
        bodyHtml: `
          <div class="kv-list">
            <div class="kv-row"><span class="kv-key">Batch ID</span><span class="kv-val mono">${escapeHtml(item.batch_id)}</span></div>
            <div class="kv-row"><span class="kv-key">Source</span><span class="kv-val">${escapeHtml(item.source)}</span></div>
            <div class="kv-row"><span class="kv-key">Category</span><span class="kv-val">${escapeHtml(item.waste_category)}</span></div>
            <div class="kv-row"><span class="kv-key">Result</span><span class="badge ${isMetal ? 'badge-red' : 'badge-green'}">${isMetal ? 'METAL DETECTED' : 'NO METAL DETECTED'}</span></div>
            <div class="kv-row"><span class="kv-key">Quantity / Weight</span><span class="kv-val">${escapeHtml(item.quantity_weight || '—')}</span></div>
            <div class="kv-row"><span class="kv-key">Date &amp; Time</span><span class="kv-val mono">${escapeHtml(item.inspection_date)} ${escapeHtml(item.inspection_time)}</span></div>
            <div class="kv-row" style="flex-direction:column;align-items:flex-start;gap:4px;">
              <span class="kv-key">Waste Description</span>
              <span class="kv-val">${escapeHtml(item.waste_description)}</span>
            </div>
            <div class="kv-row" style="flex-direction:column;align-items:flex-start;gap:4px;">
              <span class="kv-key">Notes</span>
              <span class="kv-val" style="color:var(--text-muted);">${escapeHtml(item.notes || 'None')}</span>
            </div>
          </div>
        `,
        footerHtml: `<button class="btn btn-secondary" id="m-close-view">Close</button>`,
        onMount: () => document.getElementById('m-close-view')?.addEventListener('click', closeModal),
      });
    });
  });

  // Edit Record Modal
  container.querySelectorAll('.hist-edit').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = store.inspections.find((r) => r.id === Number(btn.dataset.id));
      if (!item) return;
      openModal({
        title: `Edit Record — ${item.batch_id}`,
        bodyHtml: `
          <div class="form-grid" style="grid-template-columns:1fr;">
            <div class="form-group">
              <label class="form-label">Waste Description</label>
              <input id="edit-desc" class="form-control" type="text" value="${escapeHtml(item.waste_description)}" />
            </div>
            <div class="form-group">
              <label class="form-label">Waste Category</label>
              <select id="edit-cat" class="form-control">
                ${WASTE_CATEGORIES.map(
                  (c) => `<option value="${escapeHtml(c)}" ${c === item.waste_category ? 'selected' : ''}>${escapeHtml(c)}</option>`
                ).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Metal Detection Result</label>
              <select id="edit-res" class="form-control">
                <option value="METAL_DETECTED" ${item.detection_result === 'METAL_DETECTED' ? 'selected' : ''}>METAL DETECTED</option>
                <option value="NO_METAL_DETECTED" ${item.detection_result === 'NO_METAL_DETECTED' ? 'selected' : ''}>NO METAL DETECTED</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Quantity / Weight</label>
              <input id="edit-weight" class="form-control" type="text" value="${escapeHtml(item.quantity_weight || '')}" />
            </div>
            <div class="form-group">
              <label class="form-label">Additional Notes</label>
              <textarea id="edit-notes" class="form-control" rows="2">${escapeHtml(item.notes || '')}</textarea>
            </div>
          </div>
        `,
        footerHtml: `
          <button class="btn btn-secondary" id="m-cancel-edit">Cancel</button>
          <button class="btn btn-primary" id="m-save-edit">Save Changes</button>
        `,
        onMount: () => {
          document.getElementById('m-cancel-edit')?.addEventListener('click', closeModal);
          document.getElementById('m-save-edit')?.addEventListener('click', async () => {
            const desc = document.getElementById('edit-desc').value.trim();
            if (!desc) {
              showToast('Waste description cannot be empty.', 'error');
              return;
            }
            try {
              const updated = await api.updateInspection(item.id, {
                waste_description: desc,
                waste_category: document.getElementById('edit-cat').value,
                detection_result: document.getElementById('edit-res').value,
                quantity_weight: document.getElementById('edit-weight').value.trim(),
                notes: document.getElementById('edit-notes').value.trim(),
              });
              const idx = store.inspections.findIndex((r) => r.id === item.id);
              if (idx !== -1) store.inspections[idx] = updated;
              closeModal();
              showToast(`Batch ${item.batch_id} updated.`, 'success');
              rerender();
            } catch (err) {
              showToast(`Update failed: ${err.message}`, 'error');
            }
          });
        },
      });
    });
  });

  // Delete Record Modal
  container.querySelectorAll('.hist-del').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = store.inspections.find((r) => r.id === Number(btn.dataset.id));
      if (!item) return;
      openModal({
        title: `Delete Batch ${item.batch_id}?`,
        bodyHtml: `<p style="color:var(--text-muted);">Are you sure you want to permanently delete <strong style="color:var(--white);">${escapeHtml(item.batch_id)}</strong> from the SQLite database? This action cannot be undone.</p>`,
        footerHtml: `
          <button class="btn btn-secondary" id="m-cancel-del">Cancel</button>
          <button class="btn btn-danger" id="m-confirm-del">Delete Record</button>
        `,
        onMount: () => {
          document.getElementById('m-cancel-del')?.addEventListener('click', closeModal);
          document.getElementById('m-confirm-del')?.addEventListener('click', async () => {
            try {
              await api.deleteInspection(item.id);
              store.inspections = store.inspections.filter((r) => r.id !== item.id);
              closeModal();
              showToast(`Batch ${item.batch_id} deleted.`, 'info');
              rerender();
            } catch (err) {
              showToast(`Delete failed: ${err.message}`, 'error');
            }
          });
        },
      });
    });
  });
}
