"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type GeoFix = {
  lng: number;
  lat: number;
  accuracy: number;
  timestamp: number;
};

type Options = {
  /** Tempo máximo de refinamento após a primeira leitura (ms). */
  sampleMs?: number;
  /** Precisão considerada boa para terminar de imediato (m). */
  targetAccuracy?: number;
  /** Tempo máximo total, incluindo o pedido de permissão (ms). */
  timeoutMs?: number;
};

export function geolocationErrorMessage(err: GeolocationPositionError): string {
  if (err.code === 1) {
    return "Permissão de localização negada. Autorize a localização para este site nas definições do navegador e tente novamente.";
  }
  if (err.code === 2) {
    return "Localização indisponível. Verifique se o GPS ou o serviço de localização do dispositivo está ligado e tente novamente.";
  }
  if (err.code === 3) {
    return "Tempo esgotado ao obter a localização. Tente novamente junto a uma janela ou indique o ponto na pesquisa ou no mapa.";
  }
  return "Não foi possível obter a localização do dispositivo.";
}

export function geolocationSupportIssue(): string | null {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    return "Este dispositivo ou navegador não suporta geolocalização. Use a pesquisa de local ou marque o ponto no mapa.";
  }
  if (typeof window !== "undefined" && !window.isSecureContext) {
    return "O navegador só permite localização em HTTPS ou em localhost. Abra a aplicação em http://localhost:3000 ou use a pesquisa/mapa para indicar o ponto.";
  }
  return null;
}

/**
 * Geolocalização robusta: usa watchPosition com alta precisão, recolhe várias
 * leituras e devolve a mais precisa dentro de uma janela curta, em vez de
 * aceitar a primeira leitura (que muitas vezes é grosseira, por Wi-Fi/rede).
 */
export function useGeolocation(options: Options = {}) {
  const { sampleMs = 6000, targetAccuracy = 8, timeoutMs = 30000 } = options;
  const [locating, setLocating] = useState(false);
  const [live, setLive] = useState<GeoFix | null>(null);
  const [error, setError] = useState<string | null>(null);
  const watchRef = useRef<number | null>(null);
  const timersRef = useRef<{ refine: ReturnType<typeof setTimeout> | null; quick: ReturnType<typeof setTimeout> | null; overall: ReturnType<typeof setTimeout> | null }>({
    refine: null,
    quick: null,
    overall: null,
  });
  const finishRef = useRef<((fix: GeoFix | null) => void) | null>(null);

  const clearTimers = useCallback(() => {
    const t = timersRef.current;
    if (t.refine) clearTimeout(t.refine);
    if (t.quick) clearTimeout(t.quick);
    if (t.overall) clearTimeout(t.overall);
    timersRef.current = { refine: null, quick: null, overall: null };
  }, []);

  const cancel = useCallback(() => {
    clearTimers();
    if (watchRef.current != null && typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchRef.current);
    }
    watchRef.current = null;
    finishRef.current = null;
    setLocating(false);
  }, [clearTimers]);

  const locate = useCallback((): Promise<GeoFix | null> => {
    return new Promise((resolve) => {
      const issue = geolocationSupportIssue();
      if (issue) {
        setError(issue);
        resolve(null);
        return;
      }
      cancel();
      setLocating(true);
      setError(null);

      let best: GeoFix | null = null;
      let done = false;

      const finish = (fix: GeoFix | null) => {
        if (done) return;
        done = true;
        clearTimers();
        if (watchRef.current != null) navigator.geolocation.clearWatch(watchRef.current);
        watchRef.current = null;
        finishRef.current = null;
        setLocating(false);
        if (fix) setLive(fix);
        resolve(fix);
      };
      finishRef.current = finish;

      const startRefineTimer = () => {
        if (timersRef.current.refine) return;
        timersRef.current.refine = setTimeout(() => finish(best), sampleMs);
      };

      timersRef.current.overall = setTimeout(() => {
        if (best) finish(best);
        else {
          setError("Tempo esgotado ao obter a localização. Confirme se autorizou a localização e tente novamente, ou use a pesquisa/mapa.");
          finish(null);
        }
      }, timeoutMs);

      try {
        watchRef.current = navigator.geolocation.watchPosition(
          (pos) => {
            const { latitude, longitude, accuracy } = pos.coords;
            if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;
            if (latitude === 0 && longitude === 0) return;
            const fix: GeoFix = {
              lng: longitude,
              lat: latitude,
              accuracy: Number.isFinite(accuracy) && accuracy > 0 ? accuracy : 100,
              timestamp: pos.timestamp || Date.now(),
            };
            if (!best || fix.accuracy < best.accuracy) {
              best = fix;
              setLive(fix);
            }
            startRefineTimer();
            if (best && best.accuracy <= targetAccuracy) {
              finish(best);
              return;
            }
            if (best && best.accuracy <= 25 && !timersRef.current.quick) {
              timersRef.current.quick = setTimeout(() => finish(best), 2200);
            }
          },
          (err) => {
            if (best) {
              finish(best);
              return;
            }
            setError(geolocationErrorMessage(err));
            finish(null);
          },
          { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }
        );
      } catch {
        setError("Não foi possível iniciar a geolocalização neste navegador. Use a pesquisa/mapa.");
        finish(null);
      }
    });
  }, [cancel, clearTimers, sampleMs, targetAccuracy, timeoutMs]);

  useEffect(() => {
    return () => {
      clearTimers();
      if (watchRef.current != null && typeof navigator !== "undefined" && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchRef.current);
      }
    };
  }, [clearTimers]);

  return { locating, live, error, setError, locate, cancel };
}
