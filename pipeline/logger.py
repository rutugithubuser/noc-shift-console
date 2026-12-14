"""One logger for the whole app: prints to console and writes out/pipeline.log."""
import logging
from .config import OUT_DIR


def get_logger(name="noc"):
    OUT_DIR.mkdir(exist_ok=True)
    log = logging.getLogger(name)
    if log.handlers:                    # already set up
        return log
    log.setLevel(logging.INFO)
    fmt = logging.Formatter("%(asctime)s %(levelname)s [%(processName)s] %(message)s")
    for h in (logging.StreamHandler(), logging.FileHandler(OUT_DIR / "pipeline.log")):
        h.setFormatter(fmt)
        log.addHandler(h)
    return log
