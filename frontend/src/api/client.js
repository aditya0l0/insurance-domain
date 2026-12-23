import axios from 'axios';

export const AUTH_TOKEN_STORAGE_KEY = 'insurance_auth_token';

const PUBLIC_AUTH_401_EXEMPT_PATHS = ['/auth/login', '/auth/recover-password'];

let unauthorizedHandler = null;

export function getStoredToken() {
  try {
    return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors in restricted browser contexts
  }
}

export function clearStoredToken() {
  setStoredToken(null);
}

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = typeof handler === 'function' ? handler : null;
  return () => {
    if (unauthorizedHandler === handler) {
      unauthorizedHandler = null;
    }
  };
}

function isPublicAuthPath(url) {
  if (!url) return false;
  return PUBLIC_AUTH_401_EXEMPT_PATHS.some((path) => url.includes(path));
}

const apiClient = axios.create({
  baseURL: '/api',
  timeout: 10000,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
});

export function normalizeApiError(error) {
  if (
    axios.isCancel(error) ||
    error?.code === 'ERR_CANCELED' ||
    error?.name === 'CanceledError' ||
    error?.name === 'AbortError'
  ) {
    return {
      status: 0,
      code: 'ERR_CANCELED',
      isCanceled: true,
      message: 'Request was canceled.',
      fieldErrors: null,
      data: null,
    };
  }

  if (error?.response) {
    const { status, data } = error.response;
    const message =
      data?.detail ||
      data?.message ||
      data?.title ||
      (status === 503
        ? 'Backend service or database is currently unavailable.'
        : `Request failed with HTTP status ${status}.`);

    return {
      status,
      message,
      fieldErrors: data?.fieldErrors ?? null,
      data: data ?? null,
    };
  }

  return {
    status: 0,
    message:
      error?.message ||
      'Unable to reach the backend API. Ensure the Spring Boot server is running.',
    fieldErrors: null,
    data: null,
  };
}

apiClient.interceptors.request.use(
  (config) => {
    const token = getStoredToken();
    if (token) {
      config.headers = config.headers || {};
      if (!config.headers.Authorization) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const normalized = normalizeApiError(error);
    if (normalized.isCanceled) {
      return Promise.reject(normalized);
    }
    const requestUrl = error?.config?.url || '';
    if (normalized.status === 401 && !isPublicAuthPath(requestUrl) && unauthorizedHandler) {
      unauthorizedHandler(normalized);
    }
    return Promise.reject(normalized);
  }
);

export default apiClient;
