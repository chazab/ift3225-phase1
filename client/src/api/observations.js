import { apiFetch, invalidateCache } from './client';

export const getObservations = (location) =>
  apiFetch(`/observations${location ? `?location=${encodeURIComponent(location)}` : ''}`);

export const submitObservation = async (data) => {
  const result = await apiFetch('/observations', {
    method: 'POST',
    body: JSON.stringify(data)
  });
  invalidateCache(`/ambiance/${encodeURIComponent(data.location)}/current`);
  return result;
};
