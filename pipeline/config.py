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
