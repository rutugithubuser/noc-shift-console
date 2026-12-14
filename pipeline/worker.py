"""Worker process: dedupes rows (R1), closes intervals after the late limit (R2),
then turns each cell's closed rows into clean numbers (R3 traffic, R7 PRB).

Each worker owns a fixed set of sites, so all cells of a site land in the same worker.
Rows wait in a small 'pending' buffer per cell. When the newest timestamp seen is more than
2 hours ahead of an interval, no more rows can arrive for it (R2), so we close it.
"""
from datetime import datetime, timezone
from .config import INTERVAL_SEC, LATE_LIMIT_SEC, FEED_START, PRB_RATIO_VENDORS


def to_epoch(ts):
    return int(datetime.strptime(ts, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc).timestamp())


START = to_epoch(FEED_START)


def clean_prb(raw, vendor):
    """R7: PRB as a 0-100 percentage, or None when empty."""
    if raw == "":
        return None
    value = float(raw)
    if vendor in PRB_RATIO_VENDORS:            # this vendor sends 0-1, convert to %
        value *= 100
    return value


def clean_cell(raw, vendor):
    """Turn one cell's deduped raw rows {idx: (seq, row)} into clean readings, oldest first.

    clean reading = [avail_sec, volume_bytes, prb_pct, rrc_conn, drop_calls, call_attempts]
    Kept as its own function so late rows (change request) can re-clean only the cells they touch.
    """
    done, last_counter = {}, None
    for idx in sorted(raw):
        r = raw[idx][1]
        counter = int(r[3])
        if last_counter is None:
            volume = 0                             # first reading counts as zero (R3)
        elif counter >= last_counter:
            volume = counter - last_counter
        else:
            volume = counter                       # counter went down = cell restarted
        last_counter = counter
        done[idx] = [int(r[8]), volume, clean_prb(r[4], vendor), float(r[5]), int(r[6]), int(r[7])]
    return done


class CellState:
    """Everything one worker remembers about one cell."""

    def __init__(self, vendor):
        self.vendor = vendor
        self.pending = {}        # interval index -> (ingest_seq, row), still open
        self.done = {}           # interval index -> (ingest_seq, row), closed

    def add(self, idx, seq, row):
        """Keep the row with the highest ingest_seq (R1). Returns True if a duplicate was seen."""
        best = self.pending.get(idx)
        if best is None or seq > best[0]:
            self.pending[idx] = (seq, row)
            return best is not None
        return True

    def flush(self, upto_idx):
        """Close every pending interval with index < upto_idx (R2: nothing more can arrive)."""
        for idx in [i for i in self.pending if i < upto_idx]:
            self.done[idx] = self.pending.pop(idx)


def run_worker(worker_id, vendors, in_q, out_q):
    cells = {}                   # cell_id -> CellState
    newest = 0                   # newest interval start (epoch) seen by this worker
    rows = dups = too_late = 0
    late_slots = LATE_LIMIT_SEC // INTERVAL_SEC

    while True:
        batch = in_q.get()
        if batch is None:                          # end of file
            break
        for r in batch:
            # r = [ingest_seq, ts, cell_id, dl_bytes_total, prb_util, rrc_conn, drop_calls, call_attempts, avail_sec]
            rows += 1
            t = to_epoch(r[1])
            idx = (t - START) // INTERVAL_SEC
            st = cells.get(r[2])
            if st is None:
                st = cells[r[2]] = CellState(vendors.get(r[2], "UNKNOWN"))
            if idx in st.done:                     # arrived after we closed the interval
                too_late += 1
                continue
            if st.add(idx, int(r[0]), r):
                dups += 1
            newest = max(newest, t)
        # close intervals that can no longer receive rows (R2)
        safe_idx = (newest - START) // INTERVAL_SEC - late_slots
        for st in cells.values():
            st.flush(safe_idx)

    for st in cells.values():                      # end of feed: close everything
        st.flush(10 ** 9)

    raw = {cid: st.done for cid, st in cells.items()}
    clean = {cid: clean_cell(st.done, st.vendor) for cid, st in cells.items()}
    out_q.put((worker_id, raw, clean, {"rows": rows, "duplicates": dups, "too_late": too_late}))
