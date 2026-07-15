import { apiFetch } from './client';

export const getLocations = () => apiFetch('/locations');
export const getLocation = (name) => apiFetch(`/locations/${name}`);
