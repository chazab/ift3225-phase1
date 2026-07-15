import { apiFetch } from './client';

export const getMe = () => apiFetch('/users/me');
export const getMyObservations = () => apiFetch('/users/me/observations');
export const getMyFavorites = () => apiFetch('/users/me/favorites');
export const addFavorite = (location) =>
  apiFetch(`/users/me/favorites/${encodeURIComponent(location)}`, { method: 'POST' });
export const removeFavorite = (location) =>
  apiFetch(`/users/me/favorites/${encodeURIComponent(location)}`, { method: 'DELETE' });
