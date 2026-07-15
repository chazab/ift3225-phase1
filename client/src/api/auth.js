import { apiFetch } from './client';

export const register = (email, password) =>
  apiFetch('/users/register', {
    method: 'POST',
    body: JSON.stringify({ email, password })
  });

export const login = (email, password) =>
  apiFetch('/users/login', {
    method: 'POST',
    body: JSON.stringify({ email, password })
  });
