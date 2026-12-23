from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from PIL import Image, ImageStat


@dataclass
class VisionResult:
    label: str
    confidence: float
    is_inconclusive: bool
    explanation: str
    limitations: str
    raw_output: dict[str, Any]
    model_name: str
    model_version: str


def _clamp(v: float, lo: float = 0.0, hi: float = 1.0) -> float:
    return max(lo, min(hi, v))


def analyze_image(image_path: str, task: str) -> VisionResult:
    """Experimental baseline image analysis using simple color statistics.

    This is NOT a validated agricultural AI model. It uses coarse RGB/HSV heuristics
    only for demonstration of the pipeline (upload -> inference -> persistence).
    """
    with Image.open(image_path) as img:
        img = img.convert("RGB")
        img_small = img.resize((64, 64))
        stat = ImageStat.Stat(img_small)
        r, g, b = [x / 255.0 for x in stat.mean]
        # luminance/greenness
        greenness = g - ((r + b) / 2.0)
        redness = r - ((g + b) / 2.0)
        yellowness = ((r + g) / 2.0) - b
        brightness = (r + g + b) / 3.0

        # simple HSV-like hue approximation
        mx = max(r, g, b)
        mn = min(r, g, b)
        diff = mx - mn or 1e-9
        if mx == r:
            hue = (60 * (((g - b) / diff) % 6)) / 360.0
        elif mx == g:
            hue = (60 * (((b - r) / diff) + 2)) / 360.0
        else:
            hue = (60 * (((r - g) / diff) + 4)) / 360.0
        sat = 0.0 if mx == 0 else diff / mx

    raw = {
        "mean_rgb": {"r": round(r, 4), "g": round(g, 4), "b": round(b, 4)},
        "greenness": round(greenness, 4),
        "redness": round(redness, 4),
        "yellowness": round(yellowness, 4),
        "brightness": round(brightness, 4),
        "hue": round(hue, 4),
        "saturation": round(sat, 4),
    }

    limitations = (
        "Heurística experimental de base (apenas estatística de cor). "
        "Não é um modelo agronómico validado. Não usar para decisões de produção. "
        "Os resultados podem estar errados consoante a luz, o fundo ou a cultura. "
        "A maturação visual não confirma maturação interna, açúcar ou sabor."
    )

    task = (task or "").lower().strip()
    if task == "maturity":
        # very rough heuristic
        if greenness > 0.05 and hue > 0.18 and hue < 0.45:
            label = "unripe"
            confidence = _clamp(0.55 + greenness)
        elif yellowness > 0.05 or (hue >= 0.08 and hue <= 0.18):
            label = "ripe"
            confidence = _clamp(0.55 + yellowness)
        elif redness > 0.05 or hue < 0.08:
            label = "overripe_or_ripe_red"
            confidence = _clamp(0.5 + redness + 0.05)
        else:
            label = "inconclusive"
            confidence = 0.35
        explanation = "Heurística baseada na cor média e em estatística HSV (domínio de verde, amarelo ou vermelho)."
    elif task == "quality":
        # crude: dark/brownish or low saturation/brightness may indicate defect
        if brightness < 0.25:
            label = "possible_defect_or_poor_lighting"
            confidence = 0.45
        elif sat < 0.15 and brightness > 0.7:
            label = "possible_damage_or_bleaching"
            confidence = 0.4
        elif greenness > 0.03 or redness > 0.03 or yellowness > 0.03:
            label = "visually_normal"
            confidence = 0.55
        else:
            label = "inconclusive"
            confidence = 0.35
        explanation = "Heurística baseada no brilho, saturação e cor dominante; não é específica de defeitos."
    elif task == "crop_health":
        if greenness > 0.04:
            label = "likely_healthy_green"
            confidence = _clamp(0.5 + greenness)
        elif yellowness > 0.04:
            label = "possible_stress_yellowing"
            confidence = _clamp(0.5 + yellowness)
        elif brightness < 0.2:
            label = "inconclusive_dark_image"
            confidence = 0.35
        else:
            label = "inconclusive"
            confidence = 0.35
        explanation = "Heurística baseada no verde e no amarelecimento; não é um diagnóstico de doenças."
    else:
        label = "unsupported_task"
        confidence = 0.0
        explanation = "Tarefa não suportada. Tarefas disponíveis: maturity, quality, crop_health."

    is_inconclusive = confidence < 0.5 or label.startswith("inconclusive") or label.startswith("unsupported")
    if is_inconclusive and not label.startswith("unsupported"):
        explanation += " Result is inconclusive - recomenda-se inspeção humana."

    return VisionResult(
        label=label,
        confidence=round(confidence, 4),
        is_inconclusive=is_inconclusive,
        explanation=explanation,
        limitations=limitations,
        raw_output=raw,
        model_name="tecagro-color-baseline",
        model_version="0.1.0-experimental",
    )
