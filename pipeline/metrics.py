"""Network-wide numbers from the clean readings."""
GB = 1_000_000_000


def compute_metrics(readings):
    total_bytes = 0
    prb_sum, prb_count, prb_empty = 0.0, 0, 0
    for intervals in readings.values():
        for avail, volume, prb, *_ in intervals.values():
            total_bytes += volume                  # R3
            if prb is None:                        # R7: leave empty values out
                prb_empty += 1
            else:
                prb_sum += prb
                prb_count += 1
    return {
        "total_gb": round(total_bytes / GB, 2),
        "mean_prb": round(prb_sum / prb_count, 2) if prb_count else 0,
        "prb_count": prb_count,
        "prb_empty": prb_empty,
    }
