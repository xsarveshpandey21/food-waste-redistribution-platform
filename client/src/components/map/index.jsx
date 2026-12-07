import { lazy, Suspense } from 'react';
import { Skeleton } from '@/components/ui';

// Leaflet (~150 KB) loads only on pages that actually show a map.
const LazyPicker = lazy(() => import('./LocationPicker'));
const LazyDonationsMap = lazy(() => import('./Maps').then((m) => ({ default: m.DonationsMap })));
const LazyPointsMap = lazy(() => import('./Maps').then((m) => ({ default: m.PointsMap })));
const LazyRouteMap = lazy(() => import('./Maps').then((m) => ({ default: m.RouteMap })));

const Fallback = ({ className = 'h-72' }) => (
  <div role="status" aria-label="Loading map">
    <Skeleton className={`w-full ${className}`} />
  </div>
);

const wrap = (Comp, defaultHeight) =>
  function MapWrapper(props) {
    return (
      <Suspense fallback={<Fallback className={props.className || defaultHeight} />}>
        <Comp {...props} />
      </Suspense>
    );
  };

export const LocationPicker = wrap(LazyPicker, 'h-72');
export const DonationsMap = wrap(LazyDonationsMap, 'h-[480px]');
export const PointsMap = wrap(LazyPointsMap, 'h-72');
export const RouteMap = wrap(LazyRouteMap, 'h-64');
