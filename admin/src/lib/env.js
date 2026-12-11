const rawSource = String(import.meta.env.VITE_ADMIN_DATA_SOURCE || (import.meta.env.PROD ? 'api' : 'mock')).trim().toLowerCase();

export const isProdBuild = Boolean(import.meta.env.PROD);
export const isMockConfiguredInProd = isProdBuild && rawSource === 'mock';
export const ADMIN_DATA_SOURCE = isProdBuild ? 'api' : (rawSource === 'api' ? 'api' : 'mock');
export const isMockMode = !isProdBuild && ADMIN_DATA_SOURCE === 'mock';
export const API_BASE_URL = String(import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1').trim().replace(/\/+$/, '');
export const PUBLIC_SITE_URL = String(import.meta.env.VITE_PUBLIC_SITE_URL || 'http://localhost:5173').trim().replace(/\/+$/, '');
