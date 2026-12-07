import { Link } from 'react-router-dom';
import { Circle, Marker, Polyline, Popup } from 'react-leaflet';
import MarkerClusterGroup from 'react-leaflet-cluster';
import { formatDistance } from '@/lib/utils';
import { toLatLngSafe as toLatLng } from '@/lib/geo';
import { BaseMap } from './leafletBase';
import { ICONS } from './icons';

/** Clustered donation markers with popups linking to the detail page. */
export function DonationsMap({ donations, origin, radiusKm, linkTo, className = 'h-[480px]' }) {
  const points = donations.map((d) => toLatLng(d.pickupLocation)).filter(Boolean);
  const me = origin ? [origin.lat, origin.lng] : null;
  return (
    <BaseMap center={me || points[0]} className={className} label="Donations map" fitPoints={me ? [me, ...points] : points}>
      {me && (
        <>
          <Marker position={me} icon={ICONS.me}>
            <Popup>Your location</Popup>
          </Marker>
          {radiusKm && <Circle center={me} radius={radiusKm * 1000} pathOptions={{ weight: 1, fillOpacity: 0.05 }} />}
        </>
      )}
      <MarkerClusterGroup chunkedLoading>
        {donations.map((d) => {
          const pos = toLatLng(d.pickupLocation);
          if (!pos) return null;
          return (
            <Marker key={d._id} position={pos} icon={ICONS.food} title={d.foodName}>
              <Popup>
                <strong>{d.foodName}</strong>
                <br />
                {d.quantity} {d.unit}
                {d.distanceKm != null && ` · ${formatDistance(d.distanceKm)}`}
                <br />
                {d.donor?.organizationName || d.donor?.name}
                <br />
                <Link to={linkTo(d)}>View details</Link>
              </Popup>
            </Marker>
          );
        })}
      </MarkerClusterGroup>
    </BaseMap>
  );
}

/** Generic point map. points: [{ id, position: [lat,lng], icon, label, popup }] */
export function PointsMap({ points, center, className = 'h-72', label = 'Map', circleKm }) {
  const pos = points.map((p) => p.position).filter(Boolean);
  return (
    <BaseMap center={center || pos[0]} className={className} label={label} fitPoints={pos}>
      {points.map((p) =>
        p.position ? (
          <Marker key={p.id} position={p.position} icon={ICONS[p.icon] || ICONS.food} title={p.label}>
            {p.popup && <Popup>{p.popup}</Popup>}
          </Marker>
        ) : null,
      )}
      {circleKm && center && <Circle center={center} radius={circleKm * 1000} pathOptions={{ weight: 1, fillOpacity: 0.04 }} />}
    </BaseMap>
  );
}

/** Pickup -> drop-off with a straight line between them. */
export function RouteMap({ pickup, drop, className = 'h-64', pickupLabel = 'Pickup', dropLabel = 'Drop-off', approximate }) {
  const a = toLatLng(pickup);
  const b = toLatLng(drop);
  return (
    <BaseMap center={a || b} className={className} label={`Route from ${pickupLabel} to ${dropLabel}`} fitPoints={[a, b]}>
      {a && (
        <Marker position={a} icon={approximate ? ICONS.approx : ICONS.pickup} title={pickupLabel}>
          <Popup>{pickupLabel}</Popup>
        </Marker>
      )}
      {b && (
        <Marker position={b} icon={ICONS.drop} title={dropLabel}>
          <Popup>{dropLabel}</Popup>
        </Marker>
      )}
      {a && b && <Polyline positions={[a, b]} pathOptions={{ dashArray: '6 8', weight: 3 }} />}
    </BaseMap>
  );
}
