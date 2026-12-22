from __future__ import annotations

from datetime import date
from typing import Any

import httpx


NASA_POWER_DAILY_URL = "https://power.larc.nasa.gov/api/temporal/daily/point"


async def fetch_nasa_power_daily(*, latitude: float, longitude: float, start: date, end: date) -> dict[str, Any]:
    params = {
        "parameters": "T2M_MIN,T2M_MAX,PRECTOTCORR,RH2M,WS2M",
        "community": "AG",
        "longitude": longitude,
        "latitude": latitude,
        "start": start.strftime("%Y%m%d"),
        "end": end.strftime("%Y%m%d"),
        "format": "JSON",
    }
    async with httpx.AsyncClient(timeout=20.0) as client:
        resp = await client.get(NASA_POWER_DAILY_URL, params=params)
        resp.raise_for_status()
        return resp.json()
