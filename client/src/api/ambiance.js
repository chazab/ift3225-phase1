import { apiFetch } from './client';

export const getCurrentAmbiance = (location) =>
  apiFetch(`/ambiance/${encodeURIComponent(location)}/current`, { ttlMs: 30 * 1000 });

export const getAmbianceHistory = (location, last = '3h') =>
  apiFetch(`/ambiance/${encodeURIComponent(location)}/history?last=${last}`);

export const getQuietHours = (location) =>
  apiFetch(`/ambiance/${encodeURIComponent(location)}/quiet-hours`);
