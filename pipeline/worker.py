"""Worker process: dedupes rows (R1) and finalises intervals once they can no longer change (R2).

Each worker owns a fixed set of sites, so all cells of a site land in the same worker.
Rows wait in a small 'pending' buffer per cell. When the newest timestamp seen is more than
2 hours ahead of an interval, no more rows can arrive for it (R2), so we finalise it.
"""
from datetime import datetime, timezone
from .config import INTERVAL_SEC, LATE_LIMIT_SEC, FEED_START


def to_epoch(ts):
    return int(datetime.strptime(ts, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc).timestamp())


START = to_epoch(FEED_START)


class CellState:
    """Everything one worker remembers about one cell."""

    def __init__(self):
        self.pending = {}        # interval index -> best row so far
        self.done = {}           # interval index -> finalised reading (dict)

    def add(self, idx, seq, row):
        best = self.pending.get(idx)
        if best is None or seq > best[0]:          # R1: highest ingest_seq wins
            self.pending[idx] = (seq, row)
            return best is not None                # True = this was a duplicate
        return True

    def flush(self, upto_idx):
        """Finalise every pending interval with index < upto_idx, in time order."""
        for idx in sorted(i for i in self.pending if i < upto_idx):
            seq, row = self.pending.pop(idx)
            self.done[idx] = row


def run_worker(worker_id, in_q, out_q):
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
            st = cells.setdefault(r[2], CellState())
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

    result = {cid: st.done for cid, st in cells.items()}
    out_q.put((worker_id, result, {"rows": rows, "duplicates": dups, "too_late": too_late}))
