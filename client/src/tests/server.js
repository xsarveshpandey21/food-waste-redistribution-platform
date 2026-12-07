import { setupServer } from 'msw/node';
import { handlers } from '@/mocks/handlers';

// Tests run against the same MSW handlers as mock mode: no real network calls.
export const server = setupServer(...handlers);
