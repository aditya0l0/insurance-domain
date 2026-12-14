import apiClient from './client';

export async function fetchPortalOverview(rolePath) {
  const response = await apiClient.get(`/${rolePath}/overview`);
  return response.data;
}
