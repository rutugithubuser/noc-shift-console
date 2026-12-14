"""Tiny Flask API: hands the pipeline's JSON output to the React console.

Run:  python api/app.py      (after:  python -m pipeline.run --workers 4)
"""
import json
import logging
from pathlib import Path
from flask import Flask, jsonify, abort

OUT_DIR = Path(__file__).resolve().parent.parent / "out"
FILES = {"summary", "incidents", "sleeping", "grid", "traffic"}

app = Flask(__name__)
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s [api] %(message)s")
log = logging.getLogger("api")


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


@app.get("/api/health")
def health():
    return jsonify({"ok": True, "files": sorted(p.stem for p in OUT_DIR.glob("*.json"))})


if __name__ == "__main__":
    app.run(port=5000, debug=False)
