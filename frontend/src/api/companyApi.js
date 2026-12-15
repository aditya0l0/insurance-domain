import apiClient from './client';

export async function fetchCompanyInfo() {
  const response = await apiClient.get('/company');
  return response.data;
}

export async function updateCompanyInfo(payload) {
  const response = await apiClient.put('/admin/company', payload);
  return response.data;
}
