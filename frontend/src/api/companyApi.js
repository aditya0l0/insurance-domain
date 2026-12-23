import apiClient from './client';

export async function fetchCompanyInfo(options = {}) {
  const response = await apiClient.get('/company', {
    signal: options.signal,
  });
  return response.data;
}

export async function updateCompanyInfo(payload) {
  const response = await apiClient.put('/admin/company', payload);
  return response.data;
}
