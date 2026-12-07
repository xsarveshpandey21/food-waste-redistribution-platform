import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';

export function OfflineBanner() {
  const online = useOnlineStatus();
  if (online) return null;
  return (
    <div role="alert" className="flex items-center justify-center gap-2 bg-fg px-4 py-2 text-sm text-bg">
      <WifiOff aria-hidden="true" className="h-4 w-4" />
      You are offline. Changes will not be saved until your connection returns.
    </div>
  );
}
