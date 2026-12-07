import { useCallback, useEffect, useState } from 'react';
import { differenceInSeconds } from 'date-fns';

export function useDebounce(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

// Re-renders every `interval` ms; returns a human countdown to `target`
export function useCountdown(target, interval = 30000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), interval);
    return () => clearInterval(t);
  }, [interval]);
  if (!target) return { label: '—', expired: false, urgent: false };
  const secs = differenceInSeconds(new Date(target), now);
  if (secs <= 0) return { label: 'Expired', expired: true, urgent: true, seconds: 0 };
  const d = Math.floor(secs / 86400);
  const h = Math.floor((secs % 86400) / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const label = d ? `${d}d ${h}h left` : h ? `${h}h ${m}m left` : `${Math.max(1, m)}m left`;
  return { label, expired: false, urgent: secs < 2 * 3600, seconds: secs };
}

const GEO_ERRORS = {
  1: 'Location permission was denied. Pick your location on the map or search an address instead.',
  2: 'Your location could not be determined. Pick it on the map instead.',
  3: 'Finding your location timed out. Try again or pick it on the map.',
};

// Browser Geolocation with permission-denied / unavailable / timeout handling
export function useGeolocation() {
  const [state, setState] = useState({ loading: false, error: null, coords: null });
  const locate = useCallback(
    () =>
      new Promise((resolve) => {
        if (!('geolocation' in navigator)) {
          const error = 'Your browser does not support location. Pick it on the map instead.';
          setState({ loading: false, error, coords: null });
          resolve(null);
          return;
        }
        setState((s) => ({ ...s, loading: true, error: null }));
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
            setState({ loading: false, error: null, coords });
            resolve(coords);
          },
          (err) => {
            setState({ loading: false, error: GEO_ERRORS[err.code] || GEO_ERRORS[2], coords: null });
            resolve(null);
          },
          { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
        );
      }),
    [],
  );
  return { ...state, locate };
}
