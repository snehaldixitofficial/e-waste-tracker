import { escapeHtml, showToast, store } from '../store.js';

export function renderAnalytics(container) {
  const data = store.inspections;
  const total = data.length;
  const pos = data.filter((i) => i.detection_result === 'METAL_DETECTED').length;
  const neg = total - pos;
  const rate = total > 0 ? ((pos / total) * 100).toFixed(1) : '0.0';
  const categoriesCount = new Set(data.map((i) => i.waste_category)).size;

  container.innerHTML = `
    <div class="page-hero">
      <div>
        <div class="hero-kicker">Reporting &amp; Telemetry</div>
        <h2 class="hero-title">ANALYTICS &amp; REPORTS</h2>
        <p class="hero-subtitle">Interactive inspection visualizations, category breakdowns, and exportable compliance reports.</p>
      </div>
      <div class="hero-actions">
        <button class="btn btn-secondary" id="an-export-csv" ${total === 0 ? 'disabled' : ''}>
          <i data-lucide="file-spreadsheet"></i> Export CSV
        </button>
        <button class="btn btn-primary" id="an-export-excel" ${total === 0 ? 'disabled' : ''}>
          <i data-lucide="download"></i> Export Excel (.xls)
        </button>
      </div>
    </div>

    <!-- Summary Statistics -->
    <section class="stats-grid">
      <div class="stat-card">
        <div class="stat-top">
          <span class="stat-label">Inspected Batches</span>
          <div class="stat-icon cyan"><i data-lucide="database"></i></div>
        </div>
        <div class="stat-value mono">${total}</div>
        <div class="stat-footer"><span>Total records in scope</span></div>
      </div>
      <div class="stat-card">
        <div class="stat-top">
          <span class="stat-label">Metal-Positive</span>
          <div class="stat-icon red"><i data-lucide="alert-octagon"></i></div>
        </div>
        <div class="stat-value mono">${pos}</div>
        <div class="stat-footer"><span>${rate}% of total volume</span></div>
      </div>
      <div class="stat-card">
        <div class="stat-top">
          <span class="stat-label">Metal-Negative</span>
          <div class="stat-icon emerald"><i data-lucide="shield-check"></i></div>
        </div>
        <div class="stat-value mono">${neg}</div>
        <div class="stat-footer"><span>Clean non-metallic</span></div>
      </div>
      <div class="stat-card">
        <div class="stat-top">
          <span class="stat-label">Active Categories</span>
          <div class="stat-icon amber"><i data-lucide="tags"></i></div>
        </div>
        <div class="stat-value mono">${categoriesCount}</div>
        <div class="stat-footer"><span>Distinct e-waste streams</span></div>
      </div>
    </section>

    ${
      total === 0
        ? `<section class="card"><div class="empty-state"><i data-lucide="bar-chart-3"></i><p>No inspection data available to plot. Add records or restore sample data in Settings.</p></div></section>`
        : `
      <div class="charts-grid-2">
        <section class="card">
          <div class="card-header">
            <div class="card-title"><i data-lucide="pie-chart"></i><span>Metal-Positive vs Metal-Negative Batches</span></div>
          </div>
          <div class="card-body"><div id="chart-donut" class="chart-box"></div></div>
        </section>

        <section class="card">
          <div class="card-header">
            <div class="card-title"><i data-lucide="bar-chart-2"></i><span>Waste Category Distribution</span></div>
          </div>
          <div class="card-body"><div id="chart-categories" class="chart-box"></div></div>
        </section>
      </div>

      <div class="charts-grid-2">
        <section class="card">
          <div class="card-header">
            <div class="card-title"><i data-lucide="calendar-days"></i><span>Daily Inspection Volume</span></div>
          </div>
          <div class="card-body"><div id="chart-daily" class="chart-box"></div></div>
        </section>

        <section class="card">
          <div class="card-header">
            <div class="card-title"><i data-lucide="calendar"></i><span>Monthly Inspection Volume</span></div>
          </div>
          <div class="card-body"><div id="chart-monthly" class="chart-box"></div></div>
        </section>
      </div>

      <section class="card">
        <div class="card-header">
          <div class="card-title"><i data-lucide="trending-up"></i><span>Metal Detection Rate Trend (%)</span></div>
        </div>
        <div class="card-body"><div id="chart-trend" class="chart-box"></div></div>
      </section>
    `
    }
  `;

  document.getElementById('an-export-csv')?.addEventListener('click', () => exportCsv(data));
  document.getElementById('an-export-excel')?.addEventListener('click', () => exportExcel(data));

  if (total > 0 && window.Plotly) {
    renderCharts(data, pos, neg);
  }
}

function renderCharts(data, pos, neg) {
  const baseLayout = {
    paper_bgcolor: 'rgba(0,0,0,0)',
    plot_bgcolor: 'rgba(0,0,0,0)',
    font: { family: 'Inter, sans-serif', color: '#94A3B8', size: 12 },
    margin: { t: 20, r: 20, b: 44, l: 48 },
    xaxis: { gridcolor: 'rgba(148,163,184,0.1)', zerolinecolor: 'rgba(148,163,184,0.15)' },
    yaxis: { gridcolor: 'rgba(148,163,184,0.1)', zerolinecolor: 'rgba(148,163,184,0.15)' },
  };
  const cfg = { responsive: true, displayModeBar: false };

  // 1. Donut Chart
  window.Plotly.newPlot(
    'chart-donut',
    [
      {
        values: [pos, neg],
        labels: ['Metal Detected', 'No Metal Detected'],
        type: 'pie',
        hole: 0.56,
        marker: { colors: ['#EF4444', '#10B981'] },
        textinfo: 'label+percent',
        textfont: { color: '#F8FAFC' },
      },
    ],
    { ...baseLayout, showlegend: true, legend: { orientation: 'h', y: -0.1 } },
    cfg
  );

  // 2. Category Distribution
  const catMap = {};
  data.forEach((d) => {
    catMap[d.waste_category] = (catMap[d.waste_category] || 0) + 1;
  });
  const cats = Object.keys(catMap).sort((a, b) => catMap[a] - catMap[b]);
  window.Plotly.newPlot(
    'chart-categories',
    [
      {
        type: 'bar',
        orientation: 'h',
        x: cats.map((c) => catMap[c]),
        y: cats,
        marker: { color: '#22D3EE' },
      },
    ],
    { ...baseLayout, margin: { t: 16, r: 20, b: 36, l: 160 } },
    cfg
  );

  // 3. Daily Volume
  const dayMap = {};
  data.forEach((d) => {
    if (!dayMap[d.inspection_date]) dayMap[d.inspection_date] = { pos: 0, neg: 0 };
    if (d.detection_result === 'METAL_DETECTED') dayMap[d.inspection_date].pos += 1;
    else dayMap[d.inspection_date].neg += 1;
  });
  const days = Object.keys(dayMap).sort();
  window.Plotly.newPlot(
    'chart-daily',
    [
      { name: 'Metal Detected', type: 'bar', x: days, y: days.map((d) => dayMap[d].pos), marker: { color: '#EF4444' } },
      { name: 'No Metal', type: 'bar', x: days, y: days.map((d) => dayMap[d].neg), marker: { color: '#10B981' } },
    ],
    { ...baseLayout, barmode: 'stack', legend: { orientation: 'h', y: 1.12 } },
    cfg
  );

  // 4. Monthly Volume
  const monthMap = {};
  data.forEach((d) => {
    const m = (d.inspection_date || '').slice(0, 7);
    if (m) monthMap[m] = (monthMap[m] || 0) + 1;
  });
  const months = Object.keys(monthMap).sort();
  window.Plotly.newPlot(
    'chart-monthly',
    [
      {
        type: 'bar',
        x: months,
        y: months.map((m) => monthMap[m]),
        marker: { color: '#22D3EE' },
      },
    ],
    baseLayout,
    cfg
  );

  // 5. Detection Trend (%)
  const trendRates = days.map((d) => {
    const totalDay = dayMap[d].pos + dayMap[d].neg;
    return totalDay > 0 ? Number(((dayMap[d].pos / totalDay) * 100).toFixed(1)) : 0;
  });
  window.Plotly.newPlot(
    'chart-trend',
    [
      {
        type: 'scatter',
        mode: 'lines+markers',
        x: days,
        y: trendRates,
        line: { color: '#22D3EE', width: 2.5 },
        marker: { color: '#F8FAFC', size: 7, line: { color: '#22D3EE', width: 2 } },
        fill: 'tozeroy',
        fillcolor: 'rgba(34, 211, 238, 0.10)',
      },
    ],
    { ...baseLayout, yaxis: { ...baseLayout.yaxis, range: [0, 105], ticksuffix: '%' } },
    cfg
  );
}

function downloadBlob(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function exportCsv(rows) {
  const headers = [
    'Batch ID',
    'Waste Description',
    'Waste Category',
    'Metal Detection Result',
    'Quantity / Weight',
    'Inspection Date',
    'Inspection Time',
    'Source',
    'Notes',
  ];
  const csvEscape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [
    headers.map(csvEscape).join(','),
    ...rows.map((r) =>
      [
        r.batch_id,
        r.waste_description,
        r.waste_category,
        r.detection_result,
        r.quantity_weight,
        r.inspection_date,
        r.inspection_time,
        r.source,
        r.notes,
      ]
        .map(csvEscape)
        .join(',')
    ),
  ];
  const dateTag = new Date().toISOString().slice(0, 10);
  downloadBlob(lines.join('\r\n'), `ewaste_inspections_${dateTag}.csv`, 'text/csv;charset=utf-8;');
  showToast('CSV report exported.', 'success');
}

function exportExcel(rows) {
  const cols = [
    'Batch ID',
    'Waste Description',
    'Waste Category',
    'Metal Detection Result',
    'Quantity / Weight',
    'Inspection Date',
    'Inspection Time',
    'Source',
    'Notes',
  ];
  const tableRows = rows
    .map(
      (r) => `
      <tr>
        <td>${escapeHtml(r.batch_id)}</td>
        <td>${escapeHtml(r.waste_description)}</td>
        <td>${escapeHtml(r.waste_category)}</td>
        <td>${escapeHtml(r.detection_result)}</td>
        <td>${escapeHtml(r.quantity_weight)}</td>
        <td>${escapeHtml(r.inspection_date)}</td>
        <td>${escapeHtml(r.inspection_time)}</td>
        <td>${escapeHtml(r.source)}</td>
        <td>${escapeHtml(r.notes)}</td>
      </tr>`
    )
    .join('');

  const html = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
    <head><meta charset="UTF-8" /></head>
    <body>
      <table border="1">
        <thead><tr>${cols.map((c) => `<th>${c}</th>`).join('')}</tr></thead>
        <tbody>${tableRows}</tbody>
      </table>
    </body>
    </html>
  `;
  const dateTag = new Date().toISOString().slice(0, 10);
  downloadBlob(html, `ewaste_inspections_${dateTag}.xls`, 'application/vnd.ms-excel');
  showToast('Excel (.xls) report exported.', 'success');
}
