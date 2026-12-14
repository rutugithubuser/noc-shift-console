"""AI shift summary with Google Gemini (optional).

The key is read from .env (GEMINI_API_KEY=...) which is NOT committed.
Only the pipeline's small JSON results are sent - never the raw CSV.
Uses plain urllib so no extra package is needed.
"""
import json
import os
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MODEL = "gemini-3.5-flash-lite"   # override with GEMINI_MODEL in .env

PROMPT = """You are the night-shift engineer at a mobile network operations centre writing the
handover note for the next shift. Use ONLY the facts in the JSON below. Do not invent numbers.
Write in simple English:
1. A 2-sentence headline of what happened.
2. "Needs action now" - up to 5 short bullets, most urgent first (sleeping cells, repeated or wide outages).
3. "FYI" - up to 3 short bullets (planned work, data issues).
Use IST times when you mention a time. Keep it under 180 words. Plain text, bullets with "-".

FACTS:
{facts}
"""


def load_env():
    """Tiny .env reader (KEY=value lines) so we don't need python-dotenv."""
    env_file = ROOT / ".env"
    if env_file.exists():
        for line in env_file.read_text().splitlines():
            if "=" in line and not line.strip().startswith("#"):
                key, value = line.split("=", 1)
                os.environ.setdefault(key.strip(), value.strip().strip('"'))


def build_facts(out_dir):
    summary = json.loads((out_dir / "summary.json").read_text())
    incidents = json.loads((out_dir / "incidents.json").read_text())
    sleeping = json.loads((out_dir / "sleeping.json").read_text())
    return {
        "summary": {k: summary.get(k) for k in
                    ["mode", "total_gb", "mean_prb", "incidents", "unplanned_incidents",
                     "min_down_intervals", "clean_readings", "late_rows"]},
        "incidents": [{k: i[k] for k in ["site", "cells", "start_iso", "end_iso", "minutes", "planned", "ticket"]}
                      for i in incidents],
        "sleeping_cells": [{"cell_id": s["cell_id"], "start_iso": s["start_iso"], "end_iso": s["end_iso"],
                            "minutes": s["minutes"], "evidence": s["evidence"]} for s in sleeping],
        "note": "All *_iso times are UTC. IST = UTC + 5:30.",
    }


def generate_summary(out_dir):
    load_env()
    key = os.environ.get("GEMINI_API_KEY")
    if not key:
        raise RuntimeError("No GEMINI_API_KEY in .env - the rule-based note above still works.")
    model = os.environ.get("GEMINI_MODEL", MODEL)
    body = {"contents": [{"parts": [{"text": PROMPT.format(facts=json.dumps(build_facts(out_dir)))}]}],
            "generationConfig": {"temperature": 0.2}}
    req = urllib.request.Request(
        f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
        data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json", "x-goog-api-key": key},
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as res:
            data = json.loads(res.read())
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"Gemini error {e.code}: {e.read().decode()[:300]}")
    text = data["candidates"][0]["content"]["parts"][0]["text"]
    return {"model": model, "text": text.strip()}
