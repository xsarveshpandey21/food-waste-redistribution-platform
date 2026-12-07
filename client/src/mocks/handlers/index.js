import { seedMockData } from '../seed';
import { authHandlers } from './auth';
import { publicHandlers } from './public';
import { domainHandlers } from './domain';

seedMockData();

export const handlers = [...authHandlers, ...publicHandlers, ...domainHandlers];
