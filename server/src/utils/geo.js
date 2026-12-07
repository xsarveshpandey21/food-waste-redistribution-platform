const EARTH_KM = 6371;
const rad = (d) => (d * Math.PI) / 180;

// Great-circle distance in km between two [lng, lat] pairs
function haversineKm(a, b) {
  if (!a || !b) return null;
  const [lng1, lat1] = a;
  const [lng2, lat2] = b;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.sqrt(h));
}

const round = (n, dp) => Math.round(n * 10 ** dp) / 10 ** dp;

// Privacy: ~1 km precision (2 decimal places), enough to show the area on a map
function approxPoint(point) {
  if (!point?.coordinates) return undefined;
  return { type: 'Point', coordinates: [round(point.coordinates[0], 2), round(point.coordinates[1], 2)] };
}

const roundKm = (km) => (km == null ? null : round(km, 2));

module.exports = { haversineKm, approxPoint, roundKm };
