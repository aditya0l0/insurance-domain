import apiClient, {
  AUTH_TOKEN_STORAGE_KEY,
  clearStoredToken,
  getStoredToken,
  normalizeApiError,
  setStoredToken,
  setUnauthorizedHandler,
} from '../client';

describe('API client and interceptors', () => {
  beforeEach(() => {
    window.localStorage.clear();
    setUnauthorizedHandler(null);
  });

  it('stores, reads, and clears JWT tokens in localStorage', () => {
    expect(getStoredToken()).toBeNull();
    setStoredToken('sample-jwt');
    expect(window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBe('sample-jwt');
    expect(getStoredToken()).toBe('sample-jwt');
    clearStoredToken();
    expect(getStoredToken()).toBeNull();
  });

  it('attaches Authorization Bearer header when token is present', () => {
    setStoredToken('my-secret-jwt');
    const requestInterceptor = apiClient.interceptors.request.handlers[0].fulfilled;
    const config = requestInterceptor({ headers: {} });
    expect(config.headers.Authorization).toBe('Bearer my-secret-jwt');
  });

  it('normalizes ProblemDetail HTTP errors, network errors, and canceled requests', () => {
    const httpErr = normalizeApiError({
      response: {
        status: 400,
        data: {
          title: 'Validation Error',
          detail: 'Request validation failed',
          fieldErrors: { planCode: 'Required' },
        },
      },
    });
    expect(httpErr).toEqual({
      status: 400,
      message: 'Request validation failed',
      fieldErrors: { planCode: 'Required' },
      data: expect.objectContaining({ title: 'Validation Error' }),
    });

    const canceled = normalizeApiError({ code: 'ERR_CANCELED', name: 'CanceledError' });
    expect(canceled.isCanceled).toBe(true);
    expect(canceled.status).toBe(0);

    const networkErr = normalizeApiError({});
    expect(networkErr.status).toBe(0);
    expect(networkErr.message).toMatch(/unable to reach the backend api/i);
  });

  it('invokes unauthorizedHandler on protected 401 responses but skips /auth/login and canceled requests', async () => {
    const onUnauthorized = vi.fn();
    const cleanup = setUnauthorizedHandler(onUnauthorized);
    const responseRejected = apiClient.interceptors.response.handlers[0].rejected;

    await expect(
      responseRejected({
        config: { url: '/admin/plans' },
        response: { status: 401, data: { detail: 'Expired token' } },
      })
    ).rejects.toMatchObject({ status: 401 });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);

    await expect(
      responseRejected({
        config: { url: '/auth/login' },
        response: { status: 401, data: { detail: 'Bad credentials' } },
      })
    ).rejects.toMatchObject({ status: 401 });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);

    await expect(
      responseRejected({
        code: 'ERR_CANCELED',
        config: { url: '/admin/plans' },
      })
    ).rejects.toMatchObject({ isCanceled: true });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);

    cleanup();
  });
});
