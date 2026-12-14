import axios from 'axios';

const apiClient = axios.create({
  baseURL: '/api',
  timeout: 10000,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
});

export function normalizeApiError(error) {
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
      data: data ?? null,
    };
  }

  return {
    status: 0,
    message:
      error?.message ||
      'Unable to reach the backend API. Ensure the Spring Boot server is running.',
    data: null,
  };
}

apiClient.interceptors.response.use(
  (response) => response,
  (error) => Promise.reject(normalizeApiError(error))
);

export default apiClient;
