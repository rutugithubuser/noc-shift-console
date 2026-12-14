"""Sleeping cells: the cell says it is ON, but carries nothing when it is normally busy.

For every interval on a day, compare with the same 5-minute slot one day earlier.
A slot is 'sleepy' when:
  - today:     avail_sec > 0 (cell is up), traffic == 0 and users == 0
  - yesterday: the same slot had traffic > 0
A cell is a suspect when it has a run of >= SLEEP_MIN_INTERVALS sleepy slots in a row
and yesterday that stretch averaged >= SLEEP_MIN_USERS_YESTERDAY users.
Because we compare against the same time yesterday, a cell that is quiet at
night every night is never flagged.
"""
from .config import (DAY_INTERVALS, SLEEP_MIN_INTERVALS, SLEEP_MIN_USERS_YESTERDAY,
                     N_INTERVALS, INTERVAL_SEC)
from .worker import START

MB = 1_000_000


def is_sleepy(today, yesterday):
    if today is None or yesterday is None:
        return False
    avail, volume, _, users, *_ = today
    return avail > 0 and volume == 0 and users == 0 and yesterday[1] > 0


def longest_sleepy_run(intervals):
    best_len, best_start, run, start = 0, None, 0, None
    for idx in range(DAY_INTERVALS, N_INTERVALS):
        if is_sleepy(intervals.get(idx), intervals.get(idx - DAY_INTERVALS)):
            if run == 0:
                start = idx
            run += 1
            if run > best_len:
                best_len, best_start = run, start
        else:
            run = 0
    return best_len, best_start


def find_sleeping(readings, cells):
    suspects = []
    for cid, intervals in readings.items():
        length, first = longest_sleepy_run(intervals)
        if length < SLEEP_MIN_INTERVALS:
            continue
        slots = range(first, first + length)
        y_users = sum(intervals[i - DAY_INTERVALS][3] for i in slots) / length
        y_mb = sum(intervals[i - DAY_INTERVALS][1] for i in slots) / length / MB
        if y_users < SLEEP_MIN_USERS_YESTERDAY:
            continue
        prbs = [intervals[i][2] for i in slots if intervals[i][2] is not None]
        suspects.append({
            "cell_id": cid,
            "site": cells[cid]["site_id"],
            "vendor": cells[cid]["vendor"],
            "start": START + first * INTERVAL_SEC,
            "end": START + (first + length) * INTERVAL_SEC,
            "minutes": length * INTERVAL_SEC // 60,
            "evidence": {
                "avail_sec_today": "300 (fully available)" if all(intervals[i][0] == 300 for i in slots) else "available",
                "traffic_mb_today": 0,
                "users_today": 0,
                "avg_prb_today": round(sum(prbs) / len(prbs), 2) if prbs else None,
                "avg_users_yesterday_same_time": round(y_users, 1),
                "avg_traffic_mb_yesterday_same_time": round(y_mb, 1),
            },
        })
    suspects.sort(key=lambda s: -s["minutes"])
    return suspects
