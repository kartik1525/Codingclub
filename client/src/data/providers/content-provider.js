import { apiProvider } from './api.provider.js';
import { staticProvider } from './static.provider.js';

const rawSource = String(import.meta.env.VITE_CONTENT_SOURCE || 'static').trim().toLowerCase();

export const CONTENT_SOURCE = rawSource === 'api' ? 'api' : 'static';
export const isApiMode = CONTENT_SOURCE === 'api';
export const contentProvider = isApiMode ? apiProvider : staticProvider;
