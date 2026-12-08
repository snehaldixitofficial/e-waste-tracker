import sqlite3
from datetime import datetime
from pathlib import Path

DB_PATH = Path(__file__).resolve().parent / "ewaste_tracker.db"

SAMPLE_INSPECTIONS = [
    {
        "batch_id": "EW-2026-001",
        "waste_description": "Assorted desktop motherboard PCBs with copper traces and solder",
        "waste_category": "Circuit Boards",
        "detection_result": "METAL_DETECTED",
        "quantity_weight": "4.2 kg",
        "inspection_date": "2026-12-07",
        "inspection_time": "10:15:22",
        "notes": "High metallic content from gold/copper contacts.",
        "source": "SAMPLE",
        "sensor_reading": "IND_VAL: 842 | METAL: HIGH",
    },
    {
        "batch_id": "EW-2026-002",
        "waste_description": "PVC-insulated USB and AC power cable offcuts (stripped ends)",
        "waste_category": "Cables & Wires",
        "detection_result": "METAL_DETECTED",
        "quantity_weight": "2.8 kg",
        "inspection_date": "2026-12-07",
        "inspection_time": "11:04:09",
        "notes": "Copper core strands triggered inductive sensor.",
        "source": "SAMPLE",
        "sensor_reading": "IND_VAL: 695 | METAL: MED",
    },
    {
        "batch_id": "EW-2026-003",
        "waste_description": "Cracked ABS plastic laptop outer shells and keyboard frames",
        "waste_category": "Computer Components",
        "detection_result": "NO_METAL_DETECTED",
        "quantity_weight": "1.9 kg",
        "inspection_date": "2026-12-06",
        "inspection_time": "16:42:50",
        "notes": "Polymer housing only, screws pre-removed.",
        "source": "SAMPLE",
        "sensor_reading": "IND_VAL: 018 | METAL: NONE",
    },
    {
        "batch_id": "EW-2026-004",
        "waste_description": "Discarded 18650 lithium-ion battery pack casings",
        "waste_category": "Batteries",
        "detection_result": "METAL_DETECTED",
        "quantity_weight": "3.1 kg",
        "inspection_date": "2026-12-06",
        "inspection_time": "14:20:11",
        "notes": "Nickel-plated steel cell enclosures detected.",
        "source": "SAMPLE",
        "sensor_reading": "IND_VAL: 910 | METAL: HIGH",
    },
    {
        "batch_id": "EW-2026-005",
        "waste_description": "Polycarbonate smartphone back covers and rubberized cases",
        "waste_category": "Mobile Phone Components",
        "detection_result": "NO_METAL_DETECTED",
        "quantity_weight": "0.85 kg",
        "inspection_date": "2026-12-05",
        "inspection_time": "15:10:33",
        "notes": "Non-metallic polymer accessories.",
        "source": "SAMPLE",
        "sensor_reading": "IND_VAL: 012 | METAL: NONE",
    },
    {
        "batch_id": "EW-2026-006",
        "waste_description": "65W laptop power adapters with internal transformer coils",
        "waste_category": "Chargers & Adapters",
        "detection_result": "METAL_DETECTED",
        "quantity_weight": "2.4 kg",
        "inspection_date": "2026-12-04",
        "inspection_time": "09:50:44",
        "notes": "Copper windings and heatsink plates.",
        "source": "SAMPLE",
        "sensor_reading": "IND_VAL: 780 | METAL: HIGH",
    },
    {
        "batch_id": "EW-2026-007",
        "waste_description": "Plastic mouse shells and silicone keypad membranes",
        "waste_category": "Electronic Accessories",
        "detection_result": "NO_METAL_DETECTED",
        "quantity_weight": "1.1 kg",
        "inspection_date": "2026-11-28",
        "inspection_time": "13:35:19",
        "notes": "Clean plastic stream.",
        "source": "SAMPLE",
        "sensor_reading": "IND_VAL: 009 | METAL: NONE",
    },
    {
        "batch_id": "EW-2026-008",
        "waste_description": "Mixed small appliance PCBs, relays, and aluminium brackets",
        "waste_category": "Mixed E-Waste",
        "detection_result": "METAL_DETECTED",
        "quantity_weight": "5.6 kg",
        "inspection_date": "2026-11-19",
        "inspection_time": "11:28:05",
        "notes": "Sorted for metal recovery.",
        "source": "SAMPLE",
        "sensor_reading": "IND_VAL: 825 | METAL: HIGH",
    },
]

DEFAULT_SETTINGS = {
    "operator_name": "Operator 01",
    "station_id": "STN-IND-01",
    "baud_rate": "115200",
    "sound_alerts": "true",
    "compact_tables": "false",
    "auto_populate_detection": "true",
}


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with get_connection() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS inspections (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                batch_id TEXT UNIQUE NOT NULL,
                waste_description TEXT NOT NULL,
                waste_category TEXT NOT NULL,
                detection_result TEXT NOT NULL,
                quantity_weight TEXT DEFAULT '',
                inspection_date TEXT NOT NULL,
                inspection_time TEXT NOT NULL,
                notes TEXT DEFAULT '',
                source TEXT NOT NULL DEFAULT 'OPERATOR',
                sensor_reading TEXT DEFAULT '',
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS detection_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                state TEXT NOT NULL,
                raw_message TEXT DEFAULT '',
                sensor_value TEXT DEFAULT '',
                timestamp TEXT NOT NULL,
                source TEXT NOT NULL DEFAULT 'HARDWARE'
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS device_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp TEXT NOT NULL,
                level TEXT NOT NULL,
                message TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            )
            """
        )

        # Seed settings if empty
        for k, v in DEFAULT_SETTINGS.items():
            conn.execute(
                "INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)",
                (k, v),
            )

        # Seed illustrative sample data only if inspections table is empty
        count = conn.execute("SELECT COUNT(*) FROM inspections").fetchone()[0]
        if count == 0:
            seed_sample_inspections(conn)

        # Seed initial honest hardware log if empty
        log_count = conn.execute("SELECT COUNT(*) FROM device_logs").fetchone()[0]
        if log_count == 0:
            now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            conn.execute(
                "INSERT INTO device_logs (timestamp, level, message) VALUES (?, ?, ?)",
                (now, "INFO", "System initialized. Waiting for ESP32 Receiver USB serial connection."),
            )
        conn.commit()


def seed_sample_inspections(conn: sqlite3.Connection) -> None:
    now = datetime.now().isoformat(timespec="seconds")
    for item in SAMPLE_INSPECTIONS:
        conn.execute(
            """
            INSERT OR IGNORE INTO inspections (
                batch_id, waste_description, waste_category, detection_result,
                quantity_weight, inspection_date, inspection_time, notes,
                source, sensor_reading, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                item["batch_id"],
                item["waste_description"],
                item["waste_category"],
                item["detection_result"],
                item["quantity_weight"],
                item["inspection_date"],
                item["inspection_time"],
                item["notes"],
                item["source"],
                item["sensor_reading"],
                now,
            ),
        )
