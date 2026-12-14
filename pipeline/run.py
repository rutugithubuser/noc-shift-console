"""Entry point: stream kpi_5min.csv into N worker processes, then combine results.

Usage:  python -m pipeline.run --workers 4
"""
import argparse
import csv
import json
import time
import zlib
from multiprocessing import Process, Queue

from .config import KPI_FILE, OUT_DIR, BATCH_SIZE
from .logger import get_logger
from .worker import run_worker
from .loaders import load_cells, load_maintenance
from .incidents import find_incidents
from .sleeping import find_sleeping
from .export import build_grid, build_traffic, suspect_series, add_iso
from .metrics import compute_metrics

log = get_logger()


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

    readings, stats = {}, {"rows": 0, "duplicates": 0, "too_late": 0}
    for _ in range(n_workers):
        _, part, s = out_q.get()
        readings.update(part)
        for k in stats:
            stats[k] += s[k]
    for p in procs:
        p.join()
    return total, readings, stats


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--workers", type=int, default=4)
    args = ap.parse_args()

    log.info("start: workers=%d file=%s", args.workers, KPI_FILE.name)
    t0 = time.perf_counter()
    cells = load_cells()
    vendors = {cid: c["vendor"] for cid, c in cells.items()}
    total, readings, stats = stream_file(args.workers, vendors)
    secs = time.perf_counter() - t0

    clean = sum(len(v) for v in readings.values())
    log.info("rows read=%d duplicates=%d too_late=%d", total, stats["duplicates"], stats["too_late"])
    log.info("A1 clean readings=%d cells=%d", clean, len(readings))
    log.info("speed: %.0f rows/sec with %d workers (%.2fs)", total / secs, args.workers, secs)

    m = compute_metrics(readings)
    log.info("A2 total traffic=%.2f GB", m["total_gb"])
    log.info("A4 mean PRB=%.2f %% (%d readings, %d empty skipped)", m["mean_prb"], m["prb_count"], m["prb_empty"])

    incidents = find_incidents(readings, cells, load_maintenance())
    unplanned = [i for i in incidents if not i["planned"]]
    log.info("A3 incidents=%d unplanned=%d planned=%d",
             len(incidents), len(unplanned), len(incidents) - len(unplanned))
    m["incidents"] = len(incidents)
    m["unplanned_incidents"] = len(unplanned)

    sleeping = find_sleeping(readings, cells)
    log.info("A5 sleeping cells=%s", ",".join(s["cell_id"] for s in sleeping))
    m["sleeping_cells"] = [s["cell_id"] for s in sleeping]

    OUT_DIR.mkdir(exist_ok=True)
    (OUT_DIR / "grid.json").write_text(json.dumps(build_grid(readings, cells, sleeping)))
    (OUT_DIR / "traffic.json").write_text(json.dumps(build_traffic(readings)))
    (OUT_DIR / "sleeping.json").write_text(json.dumps(suspect_series(readings, sleeping), indent=2))
    (OUT_DIR / "incidents.json").write_text(json.dumps(add_iso(incidents), indent=2))
    log.info("console files written to %s", OUT_DIR)
    summary = {**m, "workers": args.workers, "rows_read": total, "clean_readings": clean,
               "duplicates": stats["duplicates"], "too_late": stats["too_late"],
               "seconds": round(secs, 2), "rows_per_sec": round(total / secs)}
    (OUT_DIR / "summary.json").write_text(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
