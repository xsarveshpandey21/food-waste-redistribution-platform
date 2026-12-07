import { useEffect, useMemo, useRef, useState } from 'react';
import { Marker, useMap, useMapEvents } from 'react-leaflet';
import { Crosshair, Loader2, MapPin, Search } from 'lucide-react';
import { useDebounce, useGeolocation } from '@/hooks/common';
import { DEFAULT_CENTER } from '@/lib/constants';
import { Button, Input } from '@/components/ui';
import { BaseMap } from './leafletBase';
import { ICONS } from './icons';

function ClickToPlace({ onPick }) {
  useMapEvents({ click: (e) => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

function Recenter({ value }) {
  const map = useMap();
  useEffect(() => {
    if (value) map.setView([value.lat, value.lng], Math.max(map.getZoom(), 15));
  }, [value, map]);
  return null;
}

// Nominatim (OpenStreetMap) geocoding. Usage policy: max 1 request/second, debounced input,
// results limited to India, attribution shown below the box.
async function geocode(q, signal) {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=in&addressdetails=1&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error('Address search failed');
  return res.json();
}

/**
 * Pick a point: click/tap the map, drag the marker, "Use my current location",
 * or search an address. onChange({lat, lng}, place?) where place has a display name and area.
 */
export default function LocationPicker({ value, onChange, error, height = 'h-72' }) {
  const geo = useGeolocation();
  const [query, setQuery] = useState('');
  const debounced = useDebounce(query, 600);
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const markerRef = useRef(null);

  useEffect(() => {
    if (debounced.trim().length < 4) {
      setResults([]);
      return undefined;
    }
    const ctrl = new AbortController();
    setSearching(true);
    setSearchError('');
    geocode(debounced, ctrl.signal)
      .then(setResults)
      .catch((e) => e.name !== 'AbortError' && setSearchError('Address search is unavailable. Click the map instead.'))
      .finally(() => setSearching(false));
    return () => ctrl.abort();
  }, [debounced]);

  const handlers = useMemo(
    () => ({
      dragend() {
        const m = markerRef.current;
        if (m) {
          const { lat, lng } = m.getLatLng();
          onChange({ lat, lng });
        }
      },
    }),
    [onChange],
  );

  const useMyLocation = async () => {
    const coords = await geo.locate();
    if (coords) onChange(coords);
  };

  const center = value ? [value.lat, value.lng] : [DEFAULT_CENTER.lat, DEFAULT_CENTER.lng];

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button type="button" variant="secondary" onClick={useMyLocation} loading={geo.loading}>
          {!geo.loading && <Crosshair aria-hidden="true" className="h-4 w-4" />}
          Use my current location
        </Button>
        <div className="relative flex-1">
          <label htmlFor="address-search" className="sr-only">
            Search an address
          </label>
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted" />
          <Input
            id="address-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search an address or area (e.g. Hazratganj Lucknow)"
            className="pl-9"
            autoComplete="off"
            aria-describedby="address-search-note"
          />
          {searching && <Loader2 aria-hidden="true" className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin" />}
          {results.length > 0 && (
            <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-border bg-surface shadow-lg" role="listbox" aria-label="Address results">
              {results.map((r) => (
                <li key={r.place_id} role="option" aria-selected="false">
                  <button
                    type="button"
                    className="flex min-h-touch w-full items-start gap-2 px-3 py-2 text-left text-sm hover:bg-muted focus:bg-muted focus:outline-none"
                    onClick={() => {
                      const a = r.address || {};
                      onChange(
                        { lat: Number(r.lat), lng: Number(r.lon) },
                        {
                          displayName: r.display_name,
                          area: a.suburb || a.neighbourhood || a.city_district || a.city || a.town || '',
                          city: a.city || a.town || a.village || a.state_district || '',
                          state: a.state || '',
                          pincode: a.postcode || '',
                        },
                      );
                      setResults([]);
                      setQuery(r.display_name);
                    }}
                  >
                    <MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-fg-muted" />
                    {r.display_name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <p id="address-search-note" className="text-xs text-fg-muted">
        Address search uses OpenStreetMap Nominatim (results may be approximate). You can also click the map or drag the marker.
      </p>
      {(geo.error || searchError) && (
        <p role="alert" className="rounded border border-warning/50 bg-warning-soft px-3 py-2 text-sm">
          {geo.error || searchError}
        </p>
      )}

      <BaseMap center={center} zoom={value ? 15 : 12} className={height} label="Choose location on map">
        <ClickToPlace onPick={(p) => onChange(p)} />
        <Recenter value={value} />
        {value && (
          <Marker position={[value.lat, value.lng]} draggable eventHandlers={handlers} ref={markerRef} icon={ICONS.pickup} keyboard />
        )}
      </BaseMap>
      <p className="text-sm text-fg-muted" aria-live="polite">
        {value ? `Selected: ${value.lat.toFixed(5)}, ${value.lng.toFixed(5)}` : 'No location selected yet.'}
      </p>
      {error && (
        <p role="alert" className="text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
