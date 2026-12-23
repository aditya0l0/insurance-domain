import apiClient from './client';

export async function listBranches(search = '', options = {}) {
  const trimmed = search.trim();
  const response = await apiClient.get('/admin/branches', {
    params: trimmed ? { search: trimmed } : undefined,
    signal: options.signal,
  });
  return response.data;
}

export async function createBranch(payload) {
  const response = await apiClient.post('/admin/branches', payload);
  return response.data;
}

export async function updateBranch(branchCode, payload) {
  const response = await apiClient.put(`/admin/branches/${encodeURIComponent(branchCode)}`, payload);
  return response.data;
}

export async function deleteBranch(branchCode) {
  await apiClient.delete(`/admin/branches/${encodeURIComponent(branchCode)}`);
}

export async function listWings(branchCode = '', options = {}) {
  const trimmed = branchCode.trim();
  const response = await apiClient.get('/admin/wings', {
    params: trimmed ? { branchCode: trimmed } : undefined,
    signal: options.signal,
  });
  return response.data;
}

export async function createWing(payload) {
  const response = await apiClient.post('/admin/wings', payload);
  return response.data;
}

export async function updateWing(wingId, payload) {
  const response = await apiClient.put(`/admin/wings/${wingId}`, payload);
  return response.data;
}

export async function deleteWing(wingId) {
  await apiClient.delete(`/admin/wings/${wingId}`);
}

export async function listTdsSlabs(options = {}) {
  const response = await apiClient.get('/admin/tds', {
    signal: options.signal,
  });
  return response.data;
}

export async function createTdsSlab(payload) {
  const response = await apiClient.post('/admin/tds', payload);
  return response.data;
}

export async function updateTdsSlab(tdsId, payload) {
  const response = await apiClient.put(`/admin/tds/${encodeURIComponent(tdsId)}`, payload);
  return response.data;
}

export async function deleteTdsSlab(tdsId) {
  await apiClient.delete(`/admin/tds/${encodeURIComponent(tdsId)}`);
}
