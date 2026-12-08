"""Local HTTP server and SQLite REST API for E-Waste Tracker."""

import json
import os
import re
import subprocess
from datetime import datetime
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

import database

PORT = int(os.environ.get("EWASTE_PORT", "8080"))
ROOT_DIR = Path(__file__).resolve().parent


def scan_serial_ports() -> list[dict]:
    """List attached Windows COM ports without requiring pyserial."""
    ports = []
    try:
        # Query WMI/CIM for PnP serial ports (includes USB-to-UART / CP210x / CH340 ESP32 adapters)
        ps_cmd = (
            "Get-CimInstance Win32_SerialPort | "
            "Select-Object DeviceID, Description, Name | ConvertTo-Json -Compress"
        )
        proc = subprocess.run(
            ["powershell", "-NoProfile", "-Command", ps_cmd],
            capture_output=True,
            text=True,
            timeout=4,
        )
        if proc.returncode == 0 and proc.stdout.strip():
            data = json.loads(proc.stdout.strip())
            if isinstance(data, dict):
                data = [data]
            for item in data:
                ports.append(
                    {
                        "port": item.get("DeviceID", ""),
                        "description": item.get("Description") or item.get("Name") or "Serial Port",
                    }
                )
        # Also check .NET SerialPort::GetPortNames() in case virtual/USB CDC ports are omitted by WMI
        ps_names = "[System.IO.Ports.SerialPort]::GetPortNames() -join ','"
        proc2 = subprocess.run(
            ["powershell", "-NoProfile", "-Command", ps_names],
            capture_output=True,
            text=True,
            timeout=3,
        )
        if proc2.returncode == 0 and proc2.stdout.strip():
            known = {p["port"] for p in ports}
            for raw in proc2.stdout.strip().split(","):
                name = raw.strip()
                if name and name not in known:
                    ports.append({"port": name, "description": "USB Serial Device"})
    except Exception:
        # Fallback: parse `mode` output on Windows
        try:
            proc = subprocess.run(["cmd", "/c", "mode"], capture_output=True, text=True, timeout=3)
            for match in re.findall(r"(COM\d+):", proc.stdout or ""):
                ports.append({"port": match, "description": "Serial Port"})
        except Exception:
            pass
    return sorted(ports, key=lambda p: p["port"])


class EWasteHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT_DIR), **kwargs)

    def log_message(self, format, *args):
        # Keep console output clean and readable
        pass

    def _send_json(self, payload, status=HTTPStatus.OK):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _read_json_body(self) -> dict:
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0:
            return {}
        raw = self.rfile.read(length).decode("utf-8")
        return json.loads(raw) if raw else {}

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path

        if path == "/api/health":
            return self._send_json(
                {
                    "status": "ok",
                    "database": str(database.DB_PATH.name),
                    "hardware_connected": False,
                    "timestamp": datetime.now().isoformat(timespec="seconds"),
                }
            )

        if path == "/api/inspections":
            with database.get_connection() as conn:
                rows = conn.execute(
                    "SELECT * FROM inspections ORDER BY inspection_date DESC, inspection_time DESC, id DESC"
                ).fetchall()
            return self._send_json({"inspections": [dict(r) for r in rows]})

        if path == "/api/events":
            with database.get_connection() as conn:
                rows = conn.execute(
                    "SELECT * FROM detection_events ORDER BY id DESC LIMIT 50"
                ).fetchall()
            return self._send_json({"events": [dict(r) for r in rows]})

        if path == "/api/logs":
            with database.get_connection() as conn:
                rows = conn.execute(
                    "SELECT * FROM device_logs ORDER BY id DESC LIMIT 100"
                ).fetchall()
            return self._send_json({"logs": [dict(r) for r in rows]})

        if path == "/api/ports":
            ports = scan_serial_ports()
            return self._send_json({"ports": ports})

        if path == "/api/settings":
            with database.get_connection() as conn:
                rows = conn.execute("SELECT key, value FROM settings").fetchall()
            return self._send_json({"settings": {r["key"]: r["value"] for r in rows}})

        return super().do_GET()

    def do_POST(self):
        parsed = urlparse(self.path)
        path = parsed.path

        try:
            body = self._read_json_body()
        except json.JSONDecodeError:
            return self._send_json({"error": "Invalid JSON payload"}, HTTPStatus.BAD_REQUEST)

        if path == "/api/inspections":
            required = ["batch_id", "waste_description", "waste_category", "detection_result"]
            missing = [f for f in required if not str(body.get(f, "")).strip()]
            if missing:
                return self._send_json(
                    {"error": f"Missing required fields: {', '.join(missing)}"},
                    HTTPStatus.BAD_REQUEST,
                )

            now = datetime.now()
            insp_date = body.get("inspection_date") or now.strftime("%Y-%m-%d")
            insp_time = body.get("inspection_time") or now.strftime("%H:%M:%S")

            try:
                with database.get_connection() as conn:
                    cur = conn.execute(
                        """
                        INSERT INTO inspections (
                            batch_id, waste_description, waste_category, detection_result,
                            quantity_weight, inspection_date, inspection_time, notes,
                            source, sensor_reading, created_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            body["batch_id"].strip(),
                            body["waste_description"].strip(),
                            body["waste_category"].strip(),
                            body["detection_result"].strip(),
                            str(body.get("quantity_weight", "")).strip(),
                            insp_date,
                            insp_time,
                            str(body.get("notes", "")).strip(),
                            body.get("source", "OPERATOR"),
                            str(body.get("sensor_reading", "")).strip(),
                            now.isoformat(timespec="seconds"),
                        ),
                    )
                    conn.commit()
                    row = conn.execute(
                        "SELECT * FROM inspections WHERE id = ?", (cur.lastrowid,)
                    ).fetchone()
                return self._send_json({"inspection": dict(row)}, HTTPStatus.CREATED)
            except Exception as exc:
                return self._send_json({"error": str(exc)}, HTTPStatus.CONFLICT)

        if path == "/api/inspections/reset-sample":
            with database.get_connection() as conn:
                conn.execute("DELETE FROM inspections WHERE source = 'SAMPLE'")
                database.seed_sample_inspections(conn)
                conn.commit()
            return self._send_json({"status": "sample_restored"})

        if path == "/api/events":
            now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            with database.get_connection() as conn:
                cur = conn.execute(
                    """
                    INSERT INTO detection_events (state, raw_message, sensor_value, timestamp, source)
                    VALUES (?, ?, ?, ?, ?)
                    """,
                    (
                        body.get("state", "WAITING_FOR_WASTE"),
                        body.get("raw_message", ""),
                        body.get("sensor_value", ""),
                        body.get("timestamp", now),
                        body.get("source", "HARDWARE"),
                    ),
                )
                conn.commit()
                row = conn.execute(
                    "SELECT * FROM detection_events WHERE id = ?", (cur.lastrowid,)
                ).fetchone()
            return self._send_json({"event": dict(row)}, HTTPStatus.CREATED)

        if path == "/api/logs":
            now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            with database.get_connection() as conn:
                cur = conn.execute(
                    "INSERT INTO device_logs (timestamp, level, message) VALUES (?, ?, ?)",
                    (now, body.get("level", "INFO"), body.get("message", "")),
                )
                conn.commit()
                row = conn.execute(
                    "SELECT * FROM device_logs WHERE id = ?", (cur.lastrowid,)
                ).fetchone()
            return self._send_json({"log": dict(row)}, HTTPStatus.CREATED)

        if path == "/api/settings":
            with database.get_connection() as conn:
                for k, v in body.items():
                    conn.execute(
                        "INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)",
                        (str(k), str(v)),
                    )
                conn.commit()
            return self._send_json({"status": "saved"})

        return self._send_json({"error": "Endpoint not found"}, HTTPStatus.NOT_FOUND)

    def do_PUT(self):
        parsed = urlparse(self.path)
        path = parsed.path
        match = re.match(r"^/api/inspections/(\d+)$", path)
        if not match:
            return self._send_json({"error": "Endpoint not found"}, HTTPStatus.NOT_FOUND)

        record_id = int(match.group(1))
        try:
            body = self._read_json_body()
        except json.JSONDecodeError:
            return self._send_json({"error": "Invalid JSON payload"}, HTTPStatus.BAD_REQUEST)

        with database.get_connection() as conn:
            existing = conn.execute(
                "SELECT * FROM inspections WHERE id = ?", (record_id,)
            ).fetchone()
            if not existing:
                return self._send_json({"error": "Record not found"}, HTTPStatus.NOT_FOUND)

            conn.execute(
                """
                UPDATE inspections
                SET waste_description = ?, waste_category = ?, detection_result = ?,
                    quantity_weight = ?, inspection_date = ?, inspection_time = ?, notes = ?
                WHERE id = ?
                """,
                (
                    body.get("waste_description", existing["waste_description"]),
                    body.get("waste_category", existing["waste_category"]),
                    body.get("detection_result", existing["detection_result"]),
                    body.get("quantity_weight", existing["quantity_weight"]),
                    body.get("inspection_date", existing["inspection_date"]),
                    body.get("inspection_time", existing["inspection_time"]),
                    body.get("notes", existing["notes"]),
                    record_id,
                ),
            )
            conn.commit()
            updated = conn.execute(
                "SELECT * FROM inspections WHERE id = ?", (record_id,)
            ).fetchone()
        return self._send_json({"inspection": dict(updated)})

    def do_DELETE(self):
        parsed = urlparse(self.path)
        path = parsed.path

        if path == "/api/inspections/clear-all":
            with database.get_connection() as conn:
                conn.execute("DELETE FROM inspections")
                conn.commit()
            return self._send_json({"status": "cleared"})

        match = re.match(r"^/api/inspections/(\d+)$", path)
        if match:
            record_id = int(match.group(1))
            with database.get_connection() as conn:
                conn.execute("DELETE FROM inspections WHERE id = ?", (record_id,))
                conn.commit()
            return self._send_json({"deleted": record_id})

        return self._send_json({"error": "Endpoint not found"}, HTTPStatus.NOT_FOUND)


def main():
    database.init_db()
    server = ThreadingHTTPServer(("127.0.0.1", PORT), EWasteHandler)
    print(f"E-WASTE TRACKER running at http://127.0.0.1:{PORT}")
    print(f"SQLite database: {database.DB_PATH}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down server...")
        server.server_close()


if __name__ == "__main__":
    main()
