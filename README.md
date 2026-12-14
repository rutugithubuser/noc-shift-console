DGP1.eyJ2IjoxLCJyIjoiMjMyMDg3IiwibiI6IlJ1dHVnYW5kaGEgTWFuZSIsInMiOjE3OTcyMjg0MTM1NzEsImEiOnsiYTEiOiIyNzMzMTIiLCJhMiI6IjcxMTYxLjA2IiwiYTQiOiI0Mi4wOSIsImEzIjoiMjIiLCJhNSI6Ik1IMzI1NC0zLE1IOTcyNC0xLE1INTk0Ni0yLE1IMjk0OC0zLE1IMjEzOS0xIiwiYTYiOiI3MTE2MS42MyIsImE3IjoiMjAifSwidCI6eyJhMSI6WzIyNjgwMTcsMjI4MTY5MF0sImEyIjpbMjU3OTQwNywyNTgzNTAzXSwiYTQiOlsyNTk2MTc3LDI1OTgyMDddLCJhMyI6WzI4ODg2MDksMjg4ODc0MV0sImE1IjpbMzM3NDEwNiwzMzc0MTA2XSwiYTYiOls0NTA0OTUwLDQ1MDQ5NTBdLCJhNyI6WzQ1MTUxMTgsNDUxNTI0M119LCJjciI6NDA0NzkzNiwiZyI6ODU4MjI3M30.ml3em9

# NOC shift console

A streaming pipeline and web console for a mobile network operations centre.
It reads 48 hours of 5-minute counters from 480 cells, cleans them, and shows the next shift
what broke last night, how much traffic the network carried, and which cells look healthy but carry nothing.

**Live demo:** https://noc-shift-console-itxd.onrender.com (free plan: the first load can take 30–50 seconds while it wakes up)

## Answers (from my dataset)

| # | Question | Answer |
|---|---|---|
| A1 | Clean readings (after R1) | **273312** |
| A2 | Total traffic, GB (R3) | **71161.06** |
| A3 | Unplanned incidents (R4–R6) | **22** (28 total, 6 planned) |
| A4 | Mean PRB % (R7) | **42.09** |
| A5 | Sleeping cells | **MH3254-3, MH9724-1, MH5946-2, MH2948-3, MH2139-1** |
| A6 | Total traffic after change, GB | **71161.63** |
| A7 | Unplanned incidents after change | **20** (26 total, 6 planned) |

Every answer was also cross-checked with a separate, simple "load everything and sort" script; both agree.

## How to run

Needs Python 3.10+ and Node 18+. Put `kpi_5min.csv`, `cells.csv`, `maintenance.csv` (and `kpi_late.csv`) in `data/` — the data is not committed.

```bash
# 1. Python setup
python -m venv venv
venv\Scripts\activate            # Windows  (macOS/Linux: source venv/bin/activate)
pip install -r requirements.txt

# 2. Pipeline - original rules (A1-A5)
python -m pipeline.run --workers 4

# 3. Change request - late rows + 3-interval rule (A6, A7), without re-reading the main feed
python -m pipeline.run --late data/kpi_late.csv --min-down 3

# 4. API (terminal 1)
python api/app.py                 # http://127.0.0.1:5000/api/summary

# 5. Console (terminal 2)
cd web
npm install
npm run dev                       # open http://localhost:5173
```

Optional AI note: create a file `.env` in the repo root with `GEMINI_API_KEY=your_key` (it is git-ignored).
Without it everything still works; only the "Write AI handover note" button shows a message.

The console shows whatever the last pipeline run produced (after step 3 it shows the post-change data).
Speed test: `python -m pipeline.run --workers 1` and `--workers 4` — the speed is printed and logged.

## Stack

- **Pipeline:** plain Python (`csv`, `multiprocessing`) — no pandas, so the file is never loaded whole
- **API:** Flask, one route `/api/<name>` that serves the pipeline's JSON output
- **Console:** React (Vite) + Recharts, canvas for the cell map

## How it works

```
kpi_5min.csv --(line by line)--> main process --(batches, routed by site)--> N worker processes
                                                                                  |
                       out/*.json  <--  incidents, sleeping cells, metrics  <-----+
                           |
                  Flask /api/<name>  -->  React console
```

| File | Job |
|---|---|
| `pipeline/config.py` | every rule value in one place (late limit, min down intervals, PRB vendor, sleeping thresholds) |
| `pipeline/run.py` | streams the CSV, routes rows to workers, saves a checkpoint, writes output; `--late` mode |
| `pipeline/worker.py` | R1 dedupe, R2 closing of intervals, R3 traffic, R7 PRB |
| `pipeline/incidents.py` | R4, R5, R6 |
| `pipeline/sleeping.py` | sleeping-cell method |
| `pipeline/export.py` | JSON for the console (cell map, traffic series, evidence charts) |
| `pipeline/logger.py` | logging to console and `out/pipeline.log` |
| `api/app.py` | Flask API |
| `api/ai.py` | optional Gemini handover note |
| `web/src/` | React console |

**Streaming + workers.** The main process reads one line at a time and sends rows in batches of 2,000 to a worker.
Rows are routed by **site** (stable `crc32` hash), so all cells of a site land in the same worker.

**R1 + R2 inside each worker.** Each cell keeps a small "pending" buffer, one row per interval (highest `ingest_seq` wins).
A row is at most 2 hours late, so once the newest timestamp seen is 2 hours past an interval, nothing more can arrive
for it and it is closed. In this dataset the latest row was 115 minutes late; 0 rows arrived after their interval was closed.

**R3 traffic.** Per cell, in time order: `volume = reading - previous reading`; if the reading is lower the cell restarted,
so `volume = reading`; the first reading counts as 0. 1 GB = 1,000,000,000 bytes.

**R4–R6 incidents.** Down = `avail_sec == 0` (a missing row is not down, and never joins two down runs).
2+ down intervals in a row (3+ after the change) is a cell incident. Overlapping cell incidents on one site are merged.
An incident is planned only if it sits fully inside a maintenance window for its site (IST converted to UTC).
3 approved windows (MH3626, MH2328, MH5537) had no outage — approved does not mean the work happened.

**R7 PRB.** Empty values (1,366) are left out of the average. One vendor's ratio is multiplied by 100 (see below).

**Decommissioned cells.** 4 cells stop at their `decommissioned_at` time; that silence is shown as "decommissioned", not as down.

## What I found wrong in the data dictionary

The dictionary says **BRAVO** sends PRB as a 0–1 ratio. The data says it is **CHARLIE**:

| Vendor | PRB min | PRB max | Mean as sent |
|---|---|---|---|
| ALPHA | 0.0 | 99.5 | 41.99 |
| BRAVO | 0.0 | 99.5 | 42.19 |
| CHARLIE | 0.0 | **0.995** | **0.42** |

Every CHARLIE value is ≤ 1, while BRAVO goes up to 99.5. The data wins, so `PRB_RATIO_VENDORS = {"CHARLIE"}` in `config.py`.

## Sleeping cells — my method

A cell is a suspect when, on day 2, it has a run of **≥ 30 minutes** where it is **available** (`avail_sec > 0`) but has
**0 traffic and 0 connected users**, at a time when **the same cell had traffic at the same time yesterday**, averaging
**≥ 10 users** over that stretch.

Comparing with the same 5-minute slot one day earlier is the key: a cell that is quiet at the same time every day
(e.g. at night) is never flagged.

| Cell | Asleep for (8 Dec) | Users yesterday, same time | Traffic yesterday (MB / 5 min) |
|---|---|---|---|
| MH3254-3 | 245 min | 65.6 | 596 |
| MH9724-1 | 220 min | 36.5 | 250 |
| MH5946-2 | 180 min | 41.1 | 274 |
| MH2948-3 | 170 min | 45.1 | 322 |
| MH2139-1 | 165 min | 96.7 | 872 |

The next-closest candidate had only 25 minutes of quiet and ~1 user yesterday — normal noise — so the gap is large.
The console's "Sleeping cells" tab shows each suspect's evidence and a chart of today's users vs yesterday's.

## Change request

1. **Late rows** (`kpi_late.csv`, 95 rows, more than 2 hours late). A full run saves a checkpoint
   (`out/checkpoint.pkl`) with the deduped rows. `--late` loads it, streams only the late file, applies R1
   (66 filled gaps, 29 replaced older readings, 0 ignored) and re-cleans only the 35 cells it touched.
   The 278k-row main feed is not re-read; the late run takes about 1 second.
2. **3 down intervals for an incident.** `MIN_DOWN_INTERVALS` lives in `config.py`; `--min-down 3` sets it for the run.

After the change: clean readings 273,378 · traffic 71,161.63 GB · mean PRB 42.08% · incidents 26 (20 unplanned) ·
sleeping cells unchanged.

## Speed (rows per second)

Full run on 278,895 rows, measured with `time.perf_counter` from opening the file to all workers finishing:

| Workers | Rows/sec | Time |
|---|---|---|
| 1 | 48,102 | 5.80 s |
| 4 | 106,059 | 2.63 s |

Measured on my Windows laptop. 4 workers is about 2.2× faster than 1. It is not 4× because one process still reads and parses the CSV
and sends rows to the workers, and results have to be copied back between processes.

## Console

- **Overview:** a handover note ("what happened last night"), summary cards, network traffic chart with unplanned incidents marked, latest incidents.
  A badge in the header says which run is on screen (original rules or after the change request).
- **Incidents:** unplanned / planned / all, sortable by start or duration. Click a row to open it on the cell map.
- **Cell map:** every cell × every 5-minute interval, coloured up / partly up / down / missing / sleeping / decommissioned.
  Hover for cell, vendor, cluster, time (IST), status. An incident opened from the table shows its site's cells with the window outlined.
- **Sleeping cells:** each suspect with its evidence and a chart of today's users vs the same time yesterday.

## AI in the product

The rule-based handover note is always shown. The **"Write AI handover note"** button asks Google Gemini
(`api/ai.py`) to write the shift handover from the pipeline's results only (summary, incidents, sleeping cells —
never the raw CSV). The prompt tells it not to invent numbers and to put urgent items first; temperature is low (0.2).
The result is cached in `out/ai_summary.json` and deleted whenever the pipeline runs again, so it never describes old data.
The key stays in `.env`, which is not committed. The answers A1–A7 do not depend on AI at all.

## Logging

All steps log with timestamps and levels to the console and `out/pipeline.log`: rows read, duplicates, late rows,
speed, each answer, and files written. The API logs each request and warns if the pipeline has not been run yet.

## What I cut (time box: 3 hours)

- No database — the pipeline writes JSON files and the API serves them. Enough for one shift's data.
- No live/real-time updates in the console — it shows the result of the last pipeline run.
- No automated test suite — each answer was checked against an independent script instead.
- Late-rows mode uses a pickle checkpoint, not a proper state store.
- The sleeping-cell thresholds (30 min, 10 users) were chosen by looking at this dataset, not tuned on others.

## Use of AI

Built with Claude as a pair programmer (planning, code, checks). Every number was verified against a separate
plain script, and I can explain every file.
