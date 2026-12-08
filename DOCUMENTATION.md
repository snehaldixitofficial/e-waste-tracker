# Technical Notes

Notes on how the E-Waste Tracker backend, database, and ESP32 serial reader fit together.

## Stack Choices

- **Python stdlib (`http.server` + `sqlite3`)**: Kept everything dependency-free so it runs on any Windows lab machine with Python 3.11+ without needing `pip` or Node.js.
- **Vanilla ES modules**: `index.html` loads `js/app.js` directly, with Plotly.js and Lucide loaded from CDN.
- **Honest hardware state**: When no ESP32 is plugged in, the UI stays in `SENSOR DISCONNECTED` rather than faking a live port. Sample rows in SQLite are tagged `source = 'SAMPLE'` so they don't get mixed up with real operator/hardware entries. For demoing without hardware, the Live Detection page has a manual preview bar.

## SQLite Tables (`ewaste_tracker.db`)

Created automatically on first run of `server.py`:

- `inspections` — `id`, `batch_id` (unique), `waste_description`, `waste_category`, `detection_result` (`METAL_DETECTED` / `NO_METAL_DETECTED`), `quantity_weight`, `inspection_date`, `inspection_time`, `notes`, `source` (`SAMPLE` / `OPERATOR` / `HARDWARE`), `sensor_reading`, `created_at`
- `detection_events` — recent sensor state changes (`state`, `raw_message`, `sensor_value`, `timestamp`, `source`)
- `device_logs` — serial connection and port-scan messages
- `settings` — key/value store for operator name, station ID, baud rate, sound alerts, and table density

## API Routes (`server.py`)

- `GET /api/health` — quick server/DB check
- `GET /api/inspections`, `POST /api/inspections`, `PUT /api/inspections/<id>`, `DELETE /api/inspections/<id>`
- `POST /api/inspections/reset-sample` — restores the sample rows
- `DELETE /api/inspections/clear-all` — wipes all inspection rows
- `GET /api/events`, `POST /api/events`
- `GET /api/logs`, `POST /api/logs`
- `GET /api/ports` — checks `Win32_SerialPort` and `.NET SerialPort.GetPortNames()` for attached COM ports
- `GET /api/settings`, `POST /api/settings`

## ESP32 Serial Format

The Web Serial listener in `js/serial.js` reads newline-terminated messages at `115200` baud (configurable in Settings). It accepts either JSON or plain text:

```json
{"state":"METAL_DETECTED","val":845}
```

or:

```text
METAL:1
METAL:0
WAIT
HB:TX_OK
```
