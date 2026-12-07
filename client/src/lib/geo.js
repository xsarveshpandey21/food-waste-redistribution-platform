// GeoJSON [lng, lat] -> Leaflet [lat, lng]; null when missing. (No Leaflet import, so pages
// can use it without pulling the map bundle.)
export const toLatLngSafe = (point) =>
  Array.isArray(point?.coordinates) ? [point.coordinates[1], point.coordinates[0]] : null;
