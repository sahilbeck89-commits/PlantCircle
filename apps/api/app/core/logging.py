import logging
import sys


def configure_logging(level: int = logging.INFO) -> logging.Logger:
    """Configure structured application logging."""
    logger = logging.getLogger("plantcircle")
    if not logger.handlers:
        handler = logging.StreamHandler(sys.stdout)
        formatter = logging.Formatter(
            "%(asctime)s | %(levelname)s | %(name)s | %(message)s"
        )
        handler.setFormatter(formatter)
        logger.addHandler(handler)
    logger.setLevel(level)
    return logger


logger = configure_logging()

