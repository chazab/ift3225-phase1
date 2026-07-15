import { apiFetch } from './client';

export const getObservations = (location) =>
  apiFetch(`/observations${location ? `?location=${encodeURIComponent(location)}` : ''}`);

export const submitObservation = (data) =>
  apiFetch('/observations', {
    method: 'POST',
    body: JSON.stringify(data)
  });
