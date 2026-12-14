"""Incidents by R4, R5, R6.

R4  a reading is DOWN only when avail_sec == 0 (a missing row is NOT down)
R5  a cell incident = 2 or more DOWN intervals in a row;
    cell incidents on the same site that overlap in time are merged into one
R6  planned = the whole incident sits inside a maintenance window of its site
"""
from . import config
from .config import INTERVAL_SEC
from .worker import START


def cell_incidents(intervals):
    """Return [(first_idx, last_idx)] runs of >= MIN_DOWN_INTERVALS consecutive DOWN intervals."""
    runs, start, prev = [], None, None
    for idx in sorted(intervals):
        down = intervals[idx][0] == 0              # avail_sec == 0
        if down and start is not None and idx == prev + 1:
            prev = idx                             # run continues
            continue
        if start is not None and prev - start + 1 >= config.MIN_DOWN_INTERVALS:
            runs.append((start, prev))             # close the previous run
        start, prev = (idx, idx) if down else (None, None)
    if start is not None and prev - start + 1 >= config.MIN_DOWN_INTERVALS:
        runs.append((start, prev))
    return runs


def merge_by_site(per_cell):
    """per_cell: [(site, cell, first_idx, last_idx)] -> merged site incidents."""
    by_site = {}
    for site, cell, a, b in per_cell:
        by_site.setdefault(site, []).append((a, b, cell))

    merged = []
    for site, items in by_site.items():
        items.sort()
        cur = None
        for a, b, cell in items:
            if cur and a <= cur["last"]:          # overlaps the current incident
                cur["last"] = max(cur["last"], b)
                cur["cells"].add(cell)
            else:
                cur = {"site": site, "first": a, "last": b, "cells": {cell}}
                merged.append(cur)
    return merged


def classify(incidents, windows):
    """Mark each incident planned/unplanned (R6) and add readable times."""
    for inc in incidents:
        start = START + inc["first"] * INTERVAL_SEC
        end = START + (inc["last"] + 1) * INTERVAL_SEC   # end of the last interval
        ticket = None
        for w in windows:
            if w["site_id"] == inc["site"] and w["start"] <= start and end <= w["end"]:
                ticket = w["ticket"]
                break
        inc.update({
            "start": start, "end": end,
            "minutes": (end - start) // 60,
            "cells": sorted(inc["cells"]),
            "planned": ticket is not None,
            "ticket": ticket,
        })
    incidents.sort(key=lambda i: i["start"])
    return incidents


def find_incidents(readings, cells, windows):
    per_cell = []
    for cid, intervals in readings.items():
        for a, b in cell_incidents(intervals):
            per_cell.append((cells[cid]["site_id"], cid, a, b))
    return classify(merge_by_site(per_cell), windows)
