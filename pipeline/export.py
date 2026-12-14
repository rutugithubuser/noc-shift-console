"""Write the small JSON files the console needs (the console never reads the raw CSV).

grid.json      one status letter per cell per interval (the 'map of all cells over time')
               U up | P partly up | D down | M missing row | S sleepy | X decommissioned
traffic.json   network traffic (GB) and mean PRB per interval
"""
from datetime import datetime, timezone
from .config import N_INTERVALS, INTERVAL_SEC, DAY_INTERVALS
from .worker import START
from .sleeping import is_sleepy

GB = 1_000_000_000


def iso(epoch):
    return datetime.fromtimestamp(epoch, timezone.utc).strftime("%Y-%m-%dT%H:%MZ")


def build_grid(readings, cells, sleeping):
    sleep_ranges = {s["cell_id"]: (s["start"], s["end"]) for s in sleeping}
    rows = []
    for cid in sorted(cells, key=lambda c: (cells[c]["cluster"], c)):
        info, intervals = cells[cid], readings.get(cid, {})
        decom = info.get("decommissioned_at") or ""
        decom_epoch = int(datetime.strptime(decom, "%Y-%m-%dT%H:%M:%SZ")
                          .replace(tzinfo=timezone.utc).timestamp()) if decom else None
        letters = []
        for idx in range(N_INTERVALS):
            t = START + idx * INTERVAL_SEC
            r = intervals.get(idx)
            if decom_epoch is not None and t >= decom_epoch:
                letters.append("X")
            elif r is None:
                letters.append("M")
            elif r[0] == 0:
                letters.append("D")
            elif cid in sleep_ranges and sleep_ranges[cid][0] <= t < sleep_ranges[cid][1]:
                letters.append("S")
            elif r[0] < 300:
                letters.append("P")
            else:
                letters.append("U")
        rows.append({"cell_id": cid, "site": info["site_id"], "cluster": info["cluster"],
                     "vendor": info["vendor"], "status": "".join(letters)})
    return {"start": iso(START), "interval_min": INTERVAL_SEC // 60, "cells": rows}


def build_traffic(readings):
    gb = [0.0] * N_INTERVALS
    prb_sum, prb_n = [0.0] * N_INTERVALS, [0] * N_INTERVALS
    for intervals in readings.values():
        for idx, (avail, volume, prb, *_) in intervals.items():
            gb[idx] += volume / GB
            if prb is not None:
                prb_sum[idx] += prb
                prb_n[idx] += 1
    return [{"t": iso(START + i * INTERVAL_SEC), "gb": round(gb[i], 3),
             "prb": round(prb_sum[i] / prb_n[i], 2) if prb_n[i] else None}
            for i in range(N_INTERVALS)]


def suspect_series(readings, sleeping):
    """Day-2 traffic and users vs the same time yesterday, for each suspect (evidence chart)."""
    for s in sleeping:
        iv = readings[s["cell_id"]]
        series = []
        for idx in range(DAY_INTERVALS, N_INTERVALS):
            today, yday = iv.get(idx), iv.get(idx - DAY_INTERVALS)
            series.append({
                "t": iso(START + idx * INTERVAL_SEC)[11:16],
                "today_mb": round(today[1] / 1e6, 1) if today else None,
                "yesterday_mb": round(yday[1] / 1e6, 1) if yday else None,
                "today_users": today[3] if today else None,
                "yesterday_users": yday[3] if yday else None,
            })
        s["series"] = series
        s["start_iso"], s["end_iso"] = iso(s["start"]), iso(s["end"])
        s["chart_window"] = [iso(s["start"])[11:16], iso(s["end"] - INTERVAL_SEC)[11:16]]
    return sleeping


def add_iso(incidents):
    for inc in incidents:
        inc["start_iso"], inc["end_iso"] = iso(inc["start"]), iso(inc["end"])
    return incidents
