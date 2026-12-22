// Shared auth-session helpers + one-time HTTP wiring.
// Attaches `Authorization: Bearer <token>` to every request that targets our own API
// (axios and fetch), so individual screens don't need to remember to do it.
import axios from 'axios';

const API_ORIGIN = 'http://localhost:5191/api';

export const getToken = () => sessionStorage.getItem('token') || localStorage.getItem('token') || '';
export const getRole = () => (sessionStorage.getItem('role') || localStorage.getItem('role') || '').toLowerCase();

// Maps the stored role string to the dashboard it may open (same rules LoginPortal uses to redirect).
export const roleGroup = (role = getRole()) => {
  if (role.includes('admin') || role.includes('operator') || role.includes('manager')) return 'admin';
  if (role.includes('driver')) return 'driver';
  return 'customer';
};

// Drivers.Id of the signed-in driver, read strictly from the stored login session (no guessing / defaults).
export const getSessionDriverId = () => {
  for (const store of [sessionStorage, localStorage]) {
    try {
      const u = JSON.parse(store.getItem('user') || store.getItem('driverUser') || 'null');
      const id = u?.driverId ?? u?.DriverId;
      if (id) return Number(id);
    } catch { /* ignore malformed session data */ }
  }
  return null;
};

export const clearSession = () => {
  sessionStorage.clear();
  ['token', 'role', 'user', 'userId'].forEach((k) => localStorage.removeItem(k));
};

// True when the header is absent, empty, or a placeholder like "Bearer null" / "Bearer undefined"
const isMissingAuth = (value) => {
  if (!value) return true;
  const v = String(value).trim();
  return /^bearer\s*(null|undefined|false)?$/i.test(v);
};

const isApiUrl = (url) => typeof url === 'string' && url.startsWith(API_ORIGIN);
const isAuthEndpoint = (url) => /\/api\/Auth\//i.test(url || '');

const handleUnauthorized = (url) => {
  if (isAuthEndpoint(url)) return;           // wrong password etc. must not log the user out
  if (!getToken()) return;                   // already signed out
  clearSession();
  if (!window.location.pathname.startsWith('/login')) window.location.assign('/login');
};

let installed = false;
export const installAuthInterceptors = () => {
  if (installed) return;
  installed = true;

  axios.interceptors.request.use((config) => {
    const url = (config.baseURL || '') + (config.url || '');
    const full = /^https?:/i.test(config.url || '') ? config.url : url;
    const token = getToken();
    if (token && isApiUrl(full)) {
      config.headers = config.headers || {};
      const current = config.headers.Authorization;
      if (isMissingAuth(current)) config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  });
  axios.interceptors.response.use(
    (res) => res,
    (error) => {
      if (error?.response?.status === 401) handleUnauthorized(error.config?.url);
      return Promise.reject(error);
    }
  );

  const nativeFetch = window.fetch.bind(window);
  window.fetch = async (input, init = {}) => {
    const url = typeof input === 'string' ? input : input?.url;
    if (!isApiUrl(url)) return nativeFetch(input, init);

    const headers = new Headers(init.headers || (typeof input !== 'string' ? input.headers : undefined));
    const token = getToken();
    if (token && isMissingAuth(headers.get('Authorization'))) headers.set('Authorization', `Bearer ${token}`);
    const res = await nativeFetch(input, { ...init, headers });
    if (res.status === 401) handleUnauthorized(url);
    return res;
  };
};
