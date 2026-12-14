"""Small reference files: cells.csv and maintenance.csv."""
import csv
from datetime import datetime, timedelta, timezone
from .config import CELLS_FILE, MAINT_FILE

IST = timezone(timedelta(hours=5, minutes=30))


def load_cells():
    with open(CELLS_FILE, newline="") as f:
        return {r["cell_id"]: r for r in csv.DictReader(f)}


def load_maintenance():
    """Maintenance windows are in India time; convert to UTC epoch seconds."""
    windows = []
    with open(MAINT_FILE, newline="") as f:
        for r in csv.DictReader(f):
            start = datetime.strptime(r["start_ist"], "%Y-%m-%d %H:%M").replace(tzinfo=IST)
            end = datetime.strptime(r["end_ist"], "%Y-%m-%d %H:%M").replace(tzinfo=IST)
            windows.append({**r, "start": int(start.timestamp()), "end": int(end.timestamp())})
    return windows
