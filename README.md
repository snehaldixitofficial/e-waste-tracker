# E-Waste Tracker

Dashboard and inspection logbook for our ESP32-based e-waste metal detection setup.

## Hardware Setup

The system pairs two ESP32 boards with a simple web UI on the laptop:
- **Transmitter ESP32**: wired to the metal detector module, an OLED screen, and a buzzer. Sends detection events wirelessly to the receiver.
- **Receiver ESP32**: plugged into the laptop over USB Serial.

Waste descriptions and categories are entered manually by the operator—there is no camera, ML, or image classification involved. Only the metal detection signal comes from the sensor.

## Running Locally

Requires Python 3.11+ (uses only the standard library—`http.server` and `sqlite3`, no `pip install` needed).

```powershell
python server.py
```

Then open `http://127.0.0.1:8080` in Chrome or Edge (Web Serial API requires a Chromium-based browser if you want to connect the ESP32 directly from the Device Management tab).

## Project Structure

- `server.py` — static file server, REST endpoints, and Windows COM port lookup
- `database.py` — SQLite schema (`ewaste_tracker.db`) and initial sample rows
- `index.html`, `styles.css` — dark UI shell and layout
- `js/` — frontend state, Web Serial reader, and the 7 dashboard views

More technical notes on the database tables, API routes, and ESP32 serial format are in [DOCUMENTATION.md](DOCUMENTATION.md).
