import apiClient from './client';

export async function login({ username, password }) {
  const response = await apiClient.post('/auth/login', { username, password });
  return response.data;
}

export async function fetchCurrentUser(options = {}) {
  const response = await apiClient.get('/auth/me', {
    signal: options.signal,
  });
  return response.data;
}

export async function fetchSecurityQuestions() {
  const response = await apiClient.get('/auth/security-questions');
  return response.data;
}

export async function changePassword({ currentPassword, newPassword }) {
  const response = await apiClient.post('/auth/change-password', {
    currentPassword,
    newPassword,
  });
  return response.data;
}

export async function recoverPassword({
  username,
  questId,
  securityAnswer,
  newPassword,
}) {
  const response = await apiClient.post('/auth/recover-password', {
    username,
    questId,
    securityAnswer,
    newPassword,
  });
  return response.data;
}
