"""Entry point.

Full run   : python -m pipeline.run --workers 4
             streams kpi_5min.csv into N worker processes and saves a checkpoint.
Late rows  : python -m pipeline.run --late data/kpi_late.csv
             loads the checkpoint, applies only the late rows (R1 still applies),
             re-cleans only the cells they touch. The main feed is NOT re-read.
Rule knob  : --min-down N  (cell needs N down intervals in a row for an incident)
"""
import argparse
import csv
import json
import pickle
import time
import zlib
from multiprocessing import Process, Queue

from . import config
from .config import KPI_FILE, OUT_DIR, BATCH_SIZE, INTERVAL_SEC
from .logger import get_logger
from .worker import run_worker, clean_cell, to_epoch, START
from .loaders import load_cells, load_maintenance
from .incidents import find_incidents
from .sleeping import find_sleeping
from .export import build_grid, build_traffic, suspect_series, add_iso, build_handover
from .metrics import compute_metrics

log = get_logger()
CHECKPOINT = OUT_DIR / "checkpoint.pkl"


def pick_worker(cell_id, n):
    """Same site -> same worker. crc32 is stable across runs (Python's hash() is not)."""
    site = cell_id.split("-")[0]
    return zlib.crc32(site.encode()) % n


def stream_file(n_workers, vendors):
    in_qs = [Queue(maxsize=50) for _ in range(n_workers)]
    out_q = Queue()
    procs = [Process(target=run_worker, args=(i, vendors, in_qs[i], out_q), name=f"worker-{i}")
             for i in range(n_workers)]
    for p in procs:
        p.start()

    batches = [[] for _ in range(n_workers)]
    total = 0
    with open(KPI_FILE, newline="") as f:          # read line by line, never the whole file
        reader = csv.reader(f)
        next(reader)                               # skip header
        for row in reader:
            total += 1
            w = pick_worker(row[2], n_workers)
            batches[w].append(row)
            if len(batches[w]) >= BATCH_SIZE:
                in_qs[w].put(batches[w])
                batches[w] = []
    for w in range(n_workers):
        if batches[w]:
            in_qs[w].put(batches[w])
        in_qs[w].put(None)                         # tell worker the file is finished

    raw, readings, stats = {}, {}, {"rows": 0, "duplicates": 0, "too_late": 0}
    for _ in range(n_workers):
        _, raw_part, clean_part, s = out_q.get()
        raw.update(raw_part)
        readings.update(clean_part)
        for k in stats:
            stats[k] += s[k]
    for p in procs:
        p.join()
    return total, raw, readings, stats


def apply_late(path, raw, readings, vendors):
    """Change request: merge late rows into the saved state with R1, re-clean touched cells only."""
    touched, added, replaced, ignored, total = set(), 0, 0, 0, 0
    with open(path, newline="") as f:              # also streamed line by line
        reader = csv.reader(f)
        next(reader)
        for r in reader:
            total += 1
            idx = (to_epoch(r[1]) - START) // INTERVAL_SEC
            cell = raw.setdefault(r[2], {})
            old = cell.get(idx)
            seq = int(r[0])
            if old is None:
                added += 1                          # fills a gap
            elif seq > old[0]:
                replaced += 1                       # newer reading wins (R1)
            else:
                ignored += 1                        # older than what we have
                continue
            cell[idx] = (seq, r)
            touched.add(r[2])
    for cid in touched:
        readings[cid] = clean_cell(raw[cid], vendors.get(cid, "UNKNOWN"))
    log.info("late rows=%d filled gaps=%d replaced=%d ignored=%d cells re-cleaned=%d",
             total, added, replaced, ignored, len(touched))
    return {"late_rows": total, "late_filled": added, "late_replaced": replaced,
            "late_ignored": ignored, "late_cells": len(touched)}


def analyse_and_write(readings, cells, base):
    """Everything after cleaning: answers + console files. Same code for full and late runs."""
    m = compute_metrics(readings)
    clean = sum(len(v) for v in readings.values())
    log.info("A1 clean readings=%d cells=%d", clean, len(readings))
    log.info("A2 total traffic=%.2f GB", m["total_gb"])
    log.info("A4 mean PRB=%.2f %% (%d readings, %d empty skipped)", m["mean_prb"], m["prb_count"], m["prb_empty"])

    incidents = find_incidents(readings, cells, load_maintenance())
    unplanned = [i for i in incidents if not i["planned"]]
    log.info("A3 incidents=%d unplanned=%d planned=%d (min down intervals=%d)",
             len(incidents), len(unplanned), len(incidents) - len(unplanned), config.MIN_DOWN_INTERVALS)

    sleeping = find_sleeping(readings, cells)
    log.info("A5 sleeping cells=%s", ",".join(s["cell_id"] for s in sleeping))

    OUT_DIR.mkdir(exist_ok=True)
    (OUT_DIR / "grid.json").write_text(json.dumps(build_grid(readings, cells, sleeping)))
    (OUT_DIR / "traffic.json").write_text(json.dumps(build_traffic(readings)))
    (OUT_DIR / "sleeping.json").write_text(json.dumps(suspect_series(readings, sleeping), indent=2))
    (OUT_DIR / "incidents.json").write_text(json.dumps(add_iso(incidents), indent=2))
    summary = {**base, **m, "clean_readings": clean, "incidents": len(incidents),
               "unplanned_incidents": len(unplanned), "min_down_intervals": config.MIN_DOWN_INTERVALS,
               "sleeping_cells": [s["cell_id"] for s in sleeping],
               "mode": "after change request" if base.get("late_rows") else "original rules"}
    (OUT_DIR / "summary.json").write_text(json.dumps(summary, indent=2))
    (OUT_DIR / "handover.json").write_text(json.dumps(build_handover(summary, incidents, sleeping), indent=2))
    ai_cache = OUT_DIR / "ai_summary.json"         # old AI note no longer matches the data
    if ai_cache.exists():
        ai_cache.unlink()
    log.info("console files written to %s", OUT_DIR)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--workers", type=int, default=4)
    ap.add_argument("--late", help="apply a late-rows CSV on top of the saved checkpoint")
    ap.add_argument("--min-down", type=int, default=config.MIN_DOWN_INTERVALS,
                    help="down intervals in a row needed for an incident")
    args = ap.parse_args()
    config.MIN_DOWN_INTERVALS = args.min_down

    cells = load_cells()
    vendors = {cid: c["vendor"] for cid, c in cells.items()}

    if args.late:
        if not CHECKPOINT.exists():
            log.error("no checkpoint - run the full pipeline first")
            return
        log.info("late mode: loading checkpoint, applying %s", args.late)
        with open(CHECKPOINT, "rb") as f:
            state = pickle.load(f)
        info = apply_late(args.late, state["raw"], state["readings"], vendors)
        analyse_and_write(state["readings"], cells, {**state["base"], **info})
        return

    log.info("start: workers=%d file=%s", args.workers, KPI_FILE.name)
    t0 = time.perf_counter()
    total, raw, readings, stats = stream_file(args.workers, vendors)
    secs = time.perf_counter() - t0
    log.info("rows read=%d duplicates=%d too_late=%d", total, stats["duplicates"], stats["too_late"])
    log.info("speed: %.0f rows/sec with %d workers (%.2fs)", total / secs, args.workers, secs)

    base = {"workers": args.workers, "rows_read": total, "duplicates": stats["duplicates"],
            "too_late": stats["too_late"], "seconds": round(secs, 2), "rows_per_sec": round(total / secs)}
    OUT_DIR.mkdir(exist_ok=True)
    with open(CHECKPOINT, "wb") as f:              # saved so late rows never need a full re-read
        pickle.dump({"raw": raw, "readings": readings, "base": base}, f)
    analyse_and_write(readings, cells, base)


if __name__ == "__main__":
    main()
