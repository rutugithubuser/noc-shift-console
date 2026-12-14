"""Tiny Flask API: hands the pipeline's JSON output to the React console.

Run:  python api/app.py      (after:  python -m pipeline.run --workers 4)
"""
import json
import logging
from pathlib import Path
from flask import Flask, jsonify, abort, send_from_directory

from ai import generate_summary

OUT_DIR = Path(__file__).resolve().parent.parent / "out"
FILES = {"summary", "incidents", "sleeping", "grid", "traffic", "handover"}

DIST = Path(__file__).resolve().parent.parent / "web" / "dist"
app = Flask(__name__, static_folder=str(DIST), static_url_path="")


@app.get("/")
def index():
    return send_from_directory(DIST, "index.html")

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s [api] %(message)s")
log = logging.getLogger("api")


@app.get("/api/health")
def health():
    return jsonify({"ok": True, "files": sorted(p.stem for p in OUT_DIR.glob("*.json"))})


@app.post("/api/ai-summary")
def ai_summary():
    """Ask Gemini for a handover note. Cached in out/ai_summary.json until the pipeline runs again."""
    cache = OUT_DIR / "ai_summary.json"
    if cache.exists():
        log.info("AI summary served from cache")
        return jsonify(json.loads(cache.read_text()))
    try:
        result = generate_summary(OUT_DIR)
    except Exception as e:                         # show the reason in the console, keep the app running
        log.error("AI summary failed: %s", e)
        return jsonify({"error": str(e)}), 502
    cache.write_text(json.dumps(result, indent=2))
    log.info("AI summary generated with %s", result["model"])
    return jsonify(result)


@app.get("/api/<name>")
def get_file(name):
    if name not in FILES:
        abort(404)
    path = OUT_DIR / f"{name}.json"
    if not path.exists():
        log.warning("missing %s - run the pipeline first", path.name)
        return jsonify({"error": "Run the pipeline first: python -m pipeline.run"}), 503
    log.info("served %s", path.name)
    return jsonify(json.loads(path.read_text()))


if __name__ == "__main__":
    app.run(port=5000, debug=False)
