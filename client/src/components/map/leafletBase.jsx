import { useEffect } from 'react';
import { MapContainer, TileLayer, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { env } from '@/lib/env';
import { DEFAULT_CENTER } from '@/lib/constants';
import { cn } from '@/lib/utils';

function FitBounds({ points }) {
  const map = useMap();
  const key = JSON.stringify(points);
  useEffect(() => {
    const valid = points.filter(Boolean);
    if (valid.length === 1) map.setView(valid[0], Math.max(map.getZoom(), 14));
    else if (valid.length > 1) map.fitBounds(valid, { padding: [40, 40], maxZoom: 15 });
    // `key` captures the point values; `points` is a new array every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map]);
  return null;
}

export function BaseMap({ center, zoom = 13, children, className, label = 'Map', fitPoints }) {
  const c = center || [DEFAULT_CENTER.lat, DEFAULT_CENTER.lng];
  return (
    <div role="region" aria-label={label} className={cn('overflow-hidden rounded-lg border border-border', className)}>
      <MapContainer center={c} zoom={zoom} scrollWheelZoom keyboard className="h-full min-h-[176px] w-full">
        <TileLayer
          url={env.tileUrl}
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />
        {fitPoints && <FitBounds points={fitPoints} />}
        {children}
      </MapContainer>
    </div>
  );
}
