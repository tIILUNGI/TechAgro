export type PolygonGeometry = { type: "Polygon"; coordinates: number[][][] };

/** Área aproximada (hectares) de um polígono [lng, lat] usando projecção local equirectangular. */
export function polygonAreaHa(points: number[][]): number {
  if (!points || points.length < 3) return 0;
  const R = 6378137;
  const lat0 = (points.reduce((s, p) => s + Number(p[1]), 0) / points.length) * (Math.PI / 180);
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const [lng1, lat1] = points[i];
    const [lng2, lat2] = points[(i + 1) % points.length];
    const x1 = (Number(lng1) * Math.PI / 180) * Math.cos(lat0) * R;
    const y1 = (Number(lat1) * Math.PI / 180) * R;
    const x2 = (Number(lng2) * Math.PI / 180) * Math.cos(lat0) * R;
    const y2 = (Number(lat2) * Math.PI / 180) * R;
    area += x1 * y2 - x2 * y1;
  }
  return Math.abs(area / 2) / 10000;
}

export function polygonCentroid(points: number[][]): [number, number] | null {
  if (!points || points.length === 0) return null;
  const lng = points.reduce((s, p) => s + Number(p[0]), 0) / points.length;
  const lat = points.reduce((s, p) => s + Number(p[1]), 0) / points.length;
  return [lng, lat];
}

export type GeometryLike = {
  type?: string;
  coordinates?: unknown;
} | null | undefined;

/** Extrai o anel exterior de um Polygon ou devolve null. */
export function polygonFromGeometry(geometry: unknown): number[][] | null {
  const g = geometry as GeometryLike;
  if (!g || g.type !== "Polygon" || !Array.isArray(g.coordinates)) return null;
  const ring = (g.coordinates as unknown[])[0];
  if (!Array.isArray(ring) || ring.length < 3) return null;
  return ring.filter((c): c is number[] => Array.isArray(c) && typeof c[0] === "number" && typeof c[1] === "number");
}

export function centroidFromGeometry(geometry: unknown): [number, number] | null {
  const ring = polygonFromGeometry(geometry);
  if (ring) return polygonCentroid(ring);
  const g = geometry as GeometryLike;
  if (g && g.type === "Point" && Array.isArray(g.coordinates) && typeof g.coordinates[0] === "number") {
    return [g.coordinates[0] as number, g.coordinates[1] as number];
  }
  return null;
}

export function toPolygonGeometry(points: number[][]): PolygonGeometry {
  const closed = [...points];
  const first = closed[0];
  const last = closed[closed.length - 1];
  if (!first || !last || first[0] !== last[0] || first[1] !== last[1]) closed.push([...first]);
  return { type: "Polygon", coordinates: [closed] };
}

/** Polígono aproximado de um círculo geodésico (para representar a precisão do GPS). */
export function circlePolygon(lng: number, lat: number, radiusM: number, steps = 48): [number, number][] {
  const R = 6378137;
  const d = Math.max(1, radiusM) / R;
  const latRad = (lat * Math.PI) / 180;
  const lngRad = (lng * Math.PI) / 180;
  const pts: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const b = (i / steps) * 2 * Math.PI;
    const lat2 = Math.asin(Math.sin(latRad) * Math.cos(d) + Math.cos(latRad) * Math.sin(d) * Math.cos(b));
    const lng2 = lngRad + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(latRad), Math.cos(d) - Math.sin(latRad) * Math.sin(lat2));
    pts.push([(lng2 * 180) / Math.PI, (lat2 * 180) / Math.PI]);
  }
  return pts;
}

export function positionToPolygon(position: GeolocationPosition, sideMeters = 100): PolygonGeometry {
  const { latitude, longitude } = position.coords;
  const accuracy = Math.max(20, Math.min(500, position.coords.accuracy || 50));
  // Quadrado aproximado com base na precisão do GPS (mínimo 50 m de lado), centrado na posição.
  const half = Math.max(sideMeters, accuracy * 2) / 2;
  const dLat = half / 111320;
  const dLng = half / (111320 * Math.cos((latitude * Math.PI) / 180));
  const points = [
    [longitude - dLng, latitude - dLat],
    [longitude + dLng, latitude - dLat],
    [longitude + dLng, latitude + dLat],
    [longitude - dLng, latitude + dLat],
  ];
  return toPolygonGeometry(points);
}
