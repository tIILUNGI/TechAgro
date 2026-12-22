from __future__ import annotations

from typing import Optional


def _safe_div(numerator: float, denominator: float) -> Optional[float]:
    if denominator == 0:
        return None
    return numerator / denominator


def compute_ndvi(nir: float, red: float) -> Optional[float]:
    # NDVI = (NIR - RED) / (NIR + RED)
    return _safe_div(nir - red, nir + red)


def compute_ndmi(nir: float, swir: float) -> Optional[float]:
    # NDMI = (NIR - SWIR) / (NIR + SWIR)
    return _safe_div(nir - swir, nir + swir)


def compute_evi(nir: float, red: float, blue: float, g: float = 2.5, c1: float = 6.0, c2: float = 7.5, l: float = 1.0) -> Optional[float]:
    # EVI = G * (NIR - RED) / (NIR + C1*RED - C2*BLUE + L)
    denom = nir + (c1 * red) - (c2 * blue) + l
    return _safe_div(g * (nir - red), denom)


def compute_indices_from_bands(bands: dict) -> dict[str, Optional[float]]:
    """Compute indices from band reflectance values.
    Expected keys (case-insensitive): nir, red, blue, swir (or swir1).
    Values should be numeric reflectance (e.g. 0-1 or scaled consistently).
    """
    normalized = {str(k).lower(): v for k, v in (bands or {}).items()}
    def get(*names: str) -> Optional[float]:
        for n in names:
            if n in normalized and normalized[n] is not None:
                try:
                    return float(normalized[n])
                except (TypeError, ValueError):
                    return None
        return None

    nir = get("nir", "b8")
    red = get("red", "b4")
    blue = get("blue", "b2")
    swir = get("swir", "swir1", "b11")

    result: dict[str, Optional[float]] = {"ndvi": None, "ndmi": None, "evi": None}
    if nir is not None and red is not None:
        result["ndvi"] = compute_ndvi(nir, red)
    if nir is not None and swir is not None:
        result["ndmi"] = compute_ndmi(nir, swir)
    if nir is not None and red is not None and blue is not None:
        result["evi"] = compute_evi(nir, red, blue)
    return result
