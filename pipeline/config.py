"""Shared settings for the pipeline."""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
OUT_DIR = ROOT / "out"

KPI_FILE = DATA_DIR / "kpi_5min.csv"
CELLS_FILE = DATA_DIR / "cells.csv"
MAINT_FILE = DATA_DIR / "maintenance.csv"

FEED_START = "2026-12-07T00:00:00Z"   # interval 0
INTERVAL_SEC = 300                     # 5 minutes
N_INTERVALS = 576                      # 48 hours
LATE_LIMIT_SEC = 2 * 3600              # R2: a row is at most 2 hours late

BATCH_SIZE = 2000                      # rows sent to a worker at a time

# The data dictionary says BRAVO sends PRB as a 0-1 ratio.
# The data says otherwise: every CHARLIE value is 0-0.995, ALPHA/BRAVO go up to 99.5.
# The data wins, so CHARLIE is the ratio vendor. (see README)
PRB_RATIO_VENDORS = {"CHARLIE"}
