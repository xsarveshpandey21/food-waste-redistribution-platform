import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { env } from '@/lib/env';
import App from '@/app/App';
import '@/styles/index.css';

async function enableMocks() {
  if (!env.useMock) return;
  const { worker } = await import('@/mocks/browser');
  await worker.start({
    serviceWorker: { url: `${import.meta.env.BASE_URL}mockServiceWorker.js` },
    onUnhandledRequest: 'bypass',
    quiet: true,
  });
  console.info('[mock] Mock Service Worker active: API calls use demo data.');
}

enableMocks().finally(() => {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});
