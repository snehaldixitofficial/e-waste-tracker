// Web Serial API reader for the ESP32 Receiver node

import { api } from './api.js';
import { playAlertTone, showToast, store } from './store.js';

let activePort = null;
let activeReader = null;
let keepReading = false;

export function isWebSerialSupported() {
  return typeof navigator !== 'undefined' && 'serial' in navigator;
}

export async function connectViaWebSerial(onStateChange) {
  if (!isWebSerialSupported()) {
    await api.addLog('ERROR', 'Web Serial API is not supported in this browser. Use Chrome or Edge.');
    showToast('Web Serial API requires Chrome or Edge over localhost/HTTPS.', 'error');
    return false;
  }

  try {
    const baudRate = parseInt(store.settings.baud_rate || '115200', 10);
    activePort = await navigator.serial.requestPort();
    await activePort.open({ baudRate });

    const info = activePort.getInfo();
    const portLabel = info.usbVendorId
      ? `USB (VID:${info.usbVendorId.toString(16).toUpperCase()} PID:${info.usbProductId.toString(16).toUpperCase()})`
      : 'USB Serial Port';

    store.hardware.receiverConnected = true;
    store.hardware.transmitterConnected = false; // Becomes true upon first HB/packet
    store.hardware.serialPort = portLabel;
    store.hardware.commStatus = `Connected @ ${baudRate} baud`;
    store.hardware.detectionState = 'WAITING_FOR_WASTE';
    store.hardware.isPreviewMode = false;

    await api.addLog('INFO', `ESP32 Receiver connected on ${portLabel} at ${baudRate} baud.`);
    showToast('ESP32 Receiver connected via USB Serial.', 'success');
    onStateChange();

    keepReading = true;
    readSerialLoop(onStateChange);
    return true;
  } catch (err) {
    if (err.name !== 'NotFoundError') {
      await api.addLog('ERROR', `Serial connection failed: ${err.message}`);
      showToast(`Connection failed: ${err.message}`, 'error');
    }
    return false;
  }
}

export async function disconnectSerial(onStateChange) {
  keepReading = false;
  try {
    if (activeReader) {
      await activeReader.cancel();
      activeReader = null;
    }
    if (activePort) {
      await activePort.close();
      activePort = null;
    }
  } catch {
    // Port already closed
  }

  store.hardware.receiverConnected = false;
  store.hardware.transmitterConnected = false;
  store.hardware.serialPort = 'None';
  store.hardware.commStatus = 'Disconnected';
  store.hardware.detectionState = 'SENSOR_DISCONNECTED';
  store.hardware.isPreviewMode = false;

  await api.addLog('WARN', 'ESP32 Receiver disconnected by operator.');
  showToast('Hardware disconnected.', 'info');
  onStateChange();
}

async function readSerialLoop(onStateChange) {
  const decoder = new TextDecoderStream();
  const inputDone = activePort.readable.pipeTo(decoder.writable);
  const inputStream = decoder.readable;
  activeReader = inputStream.getReader();

  let buffer = '';
  try {
    while (keepReading) {
      const { value, done } = await activeReader.read();
      if (done) break;
      if (value) {
        buffer += value;
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() || '';
        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed) {
            await handleSerialLine(trimmed, onStateChange);
          }
        }
      }
    }
  } catch (err) {
    if (keepReading) {
      await api.addLog('ERROR', `Serial read error: ${err.message}`);
      await disconnectSerial(onStateChange);
    }
  } finally {
    if (activeReader) activeReader.releaseLock();
    await inputDone.catch(() => {});
  }
}

// Accepts JSON ({"state":"METAL_DETECTED","val":845}) or plain text (METAL:1, METAL:0, WAIT)
async function handleSerialLine(line, onStateChange) {
  const now = new Date().toLocaleTimeString('en-GB', { hour12: false });
  store.hardware.lastMessage = line;
  store.hardware.lastHeartbeat = now;
  store.hardware.transmitterConnected = true;

  let nextState = null;
  let sensorVal = '';

  try {
    const parsed = JSON.parse(line);
    if (parsed.state) nextState = parsed.state;
    if (parsed.val !== undefined) sensorVal = String(parsed.val);
  } catch {
    const upper = line.toUpperCase();
    if (upper.includes('METAL:1') || upper.includes('METAL_DETECTED')) {
      nextState = 'METAL_DETECTED';
      sensorVal = line;
    } else if (upper.includes('METAL:0') || upper.includes('NO_METAL')) {
      nextState = 'NO_METAL_DETECTED';
      sensorVal = line;
    } else if (upper.includes('WAIT')) {
      nextState = 'WAITING_FOR_WASTE';
    }
  }

  if (nextState) {
    store.hardware.detectionState = nextState;
    store.hardware.lastDetectionTime = now;
    if (sensorVal) store.hardware.sensorValue = sensorVal;
    store.hardware.eventCount += 1;

    if (nextState === 'METAL_DETECTED') playAlertTone(true);
    if (nextState === 'NO_METAL_DETECTED') playAlertTone(false);

    const saved = await api.postEvent({
      state: nextState,
      raw_message: line,
      sensor_value: sensorVal,
      timestamp: `${new Date().toISOString().slice(0, 10)} ${now}`,
      source: 'HARDWARE',
    });
    store.events.unshift(saved);
  }

  onStateChange();
}
