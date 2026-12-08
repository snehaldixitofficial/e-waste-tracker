import { api } from '../api.js';
import { connectViaWebSerial, disconnectSerial, isWebSerialSupported } from '../serial.js';
import { escapeHtml, showToast, store } from '../store.js';

export function renderDevices(container, _navigateTo, rerender) {
  const hw = store.hardware;
  const ports = store.ports;

  container.innerHTML = `
    <div class="page-hero">
      <div>
        <div class="hero-kicker">ESP32 Dual-Board Hardware Interface</div>
        <h2 class="hero-title">DEVICE MANAGEMENT</h2>
        <p class="hero-subtitle">
          Monitor the wireless ESP32 Transmitter node and manage USB Serial connectivity to the ESP32 Receiver.
        </p>
      </div>
      <div class="hero-actions">
        <button class="btn btn-secondary" id="dev-refresh-ports">
          <i data-lucide="refresh-cw"></i> Refresh Ports
        </button>
      </div>
    </div>

    <!-- Separate Device Cards -->
    <div class="devices-grid">
      <!-- ESP32 TRANSMITTER -->
      <section class="card">
        <div class="card-header">
          <div class="card-title">
            <i data-lucide="wifi"></i>
            <span>ESP32 TRANSMITTER</span>
          </div>
          <span class="badge ${hw.transmitterConnected ? 'badge-green' : 'badge-grey'}">
            ${hw.transmitterConnected ? 'ONLINE' : 'OFFLINE'}
          </span>
        </div>
        <div class="card-body">
          <div class="kv-list">
            <div class="kv-row">
              <span class="kv-key">Wireless Link Status</span>
              <span class="kv-val" style="color:${hw.transmitterConnected ? 'var(--emerald)' : 'var(--grey)'};">
                ${hw.transmitterConnected ? 'Receiving Packets (ESP-NOW / RF)' : 'No Heartbeat'}
              </span>
            </div>
            <div class="kv-row">
              <span class="kv-key">Last Heartbeat</span>
              <span class="kv-val mono">${escapeHtml(hw.lastHeartbeat)}</span>
            </div>
            <div class="kv-row">
              <span class="kv-key">Metal Detector Module</span>
              <span class="kv-val">${hw.transmitterConnected ? 'Active &amp; Calibrated' : 'Unknown (Disconnected)'}</span>
            </div>
            <div class="kv-row">
              <span class="kv-key">OLED Display &amp; Buzzer</span>
              <span class="kv-val">${hw.transmitterConnected ? 'Ready on Transmitter Node' : 'Standby / Offline'}</span>
            </div>
          </div>
        </div>
      </section>

      <!-- ESP32 RECEIVER -->
      <section class="card">
        <div class="card-header">
          <div class="card-title">
            <i data-lucide="usb"></i>
            <span>ESP32 RECEIVER</span>
          </div>
          <span class="badge ${hw.receiverConnected ? 'badge-green' : 'badge-grey'}">
            ${hw.receiverConnected ? 'CONNECTED' : 'DISCONNECTED'}
          </span>
        </div>
        <div class="card-body">
          <div class="kv-list">
            <div class="kv-row">
              <span class="kv-key">USB Connection Status</span>
              <span class="kv-val" style="color:${hw.receiverConnected ? 'var(--emerald)' : 'var(--grey)'};">
                ${hw.receiverConnected ? 'Connected to Laptop' : 'Disconnected'}
              </span>
            </div>
            <div class="kv-row">
              <span class="kv-key">Serial Port</span>
              <span class="kv-val mono">${escapeHtml(hw.serialPort)}</span>
            </div>
            <div class="kv-row">
              <span class="kv-key">Communication Status</span>
              <span class="kv-val">${escapeHtml(hw.commStatus)}</span>
            </div>
            <div class="kv-row">
              <span class="kv-key">Last Received Message</span>
              <span class="kv-val mono">${escapeHtml(hw.lastMessage)}</span>
            </div>
          </div>
        </div>
      </section>
    </div>

    <!-- COM Port Selection & Controls -->
    <section class="card" style="margin-bottom:20px;">
      <div class="card-header">
        <div class="card-title">
          <i data-lucide="plug"></i>
          <span>SERIAL PORT CONNECTION CONTROLS</span>
        </div>
        <span class="badge ${isWebSerialSupported() ? 'badge-cyan' : 'badge-amber'}">
          ${isWebSerialSupported() ? 'Web Serial API Ready' : 'Use Chrome/Edge for Web Serial'}
        </span>
      </div>
      <div class="card-body">
        <div style="display:flex;align-items:flex-end;gap:14px;flex-wrap:wrap;">
          <div class="form-group" style="flex:1;min-width:240px;">
            <label class="form-label" for="dev-port-select">
              <span>Available COM Ports (Host OS Scan)</span>
              <span class="form-hint">${ports.length} detected</span>
            </label>
            <select id="dev-port-select" class="form-control mono">
              ${
                ports.length === 0
                  ? '<option value="">No physical COM / USB-UART ports detected</option>'
                  : ports
                      .map(
                        (p) =>
                          `<option value="${escapeHtml(p.port)}" ${store.selectedPort === p.port ? 'selected' : ''}>${escapeHtml(
                            p.port
                          )} — ${escapeHtml(p.description)}</option>`
                      )
                      .join('')
              }
            </select>
          </div>

          <button class="btn btn-secondary" id="dev-scan-btn">
            <i data-lucide="search"></i> Refresh Ports
          </button>

          <button class="btn btn-primary" id="dev-connect-btn" ${hw.receiverConnected ? 'disabled' : ''}>
            <i data-lucide="cable"></i> Connect
          </button>

          <button class="btn btn-danger" id="dev-disconnect-btn" ${!hw.receiverConnected ? 'disabled' : ''}>
            <i data-lucide="unplug"></i> Disconnect
          </button>
        </div>

        <p style="margin-top:12px;font-size:12.5px;color:var(--text-muted);">
          Clicking <strong>Connect</strong> opens the browser's USB Serial port picker at
          <span class="mono">${escapeHtml(store.settings.baud_rate)}</span> baud. No simulated connection is created if hardware is absent.
        </p>
      </div>
    </section>

    <!-- Connection Logs -->
    <section class="card">
      <div class="card-header">
        <div class="card-title">
          <i data-lucide="terminal"></i>
          <span>CONNECTION LOGS</span>
        </div>
        <span class="form-hint">SQLite persisted diagnostics</span>
      </div>
      <div class="card-body">
        <div class="log-terminal">
          ${
            store.logs.length === 0
              ? '<div style="color:var(--text-muted);">No connection logs recorded.</div>'
              : store.logs
                  .map(
                    (l) => `
                <div class="log-line">
                  <span class="log-time">[${escapeHtml(l.timestamp)}]</span>
                  <span class="log-${escapeHtml(l.level)}">${escapeHtml(l.level)}</span>
                  <span>${escapeHtml(l.message)}</span>
                </div>
              `
                  )
                  .join('')
          }
        </div>
      </div>
    </section>
  `;

  const handleRefreshPorts = async () => {
    try {
      const scanned = await api.getPorts();
      store.ports = scanned;
      await api.addLog(
        scanned.length > 0 ? 'INFO' : 'WARN',
        scanned.length > 0
          ? `COM port scan found ${scanned.length} port(s): ${scanned.map((p) => p.port).join(', ')}.`
          : 'COM port scan completed: no physical ESP32 USB serial ports detected.'
      );
      store.logs = await api.getLogs();
      showToast(
        scanned.length > 0 ? `Found ${scanned.length} COM port(s).` : 'No physical COM ports detected.',
        scanned.length > 0 ? 'success' : 'info'
      );
      rerender();
    } catch (err) {
      showToast(`Port scan failed: ${err.message}`, 'error');
    }
  };

  document.getElementById('dev-refresh-ports')?.addEventListener('click', handleRefreshPorts);
  document.getElementById('dev-scan-btn')?.addEventListener('click', handleRefreshPorts);

  document.getElementById('dev-port-select')?.addEventListener('change', (e) => {
    store.selectedPort = e.target.value;
  });

  document.getElementById('dev-connect-btn')?.addEventListener('click', async () => {
    await connectViaWebSerial(async () => {
      store.logs = await api.getLogs();
      rerender();
    });
  });

  document.getElementById('dev-disconnect-btn')?.addEventListener('click', async () => {
    await disconnectSerial(async () => {
      store.logs = await api.getLogs();
      rerender();
    });
  });
}
