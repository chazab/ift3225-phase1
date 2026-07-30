import { apiFetch } from './client';

export const getLocations = () => apiFetch('/locations', { ttlMs: 5 * 60 * 1000 });
export const getLocation = (name) => apiFetch(`/locations/${name}`);
