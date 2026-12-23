import apiClient from './client';

function buildPlanQueryParams({ branchCode = '', planType = '', status = '', search = '' } = {}) {
  const params = {};
  if (branchCode && branchCode.trim()) params.branchCode = branchCode.trim();
  if (planType && planType.trim()) params.planType = planType.trim();
  if (status && status.trim()) params.status = status.trim();
  if (search && search.trim()) params.search = search.trim();
  return Object.keys(params).length > 0 ? params : undefined;
}

export async function listPublicPlans(filters = {}, options = {}) {
  const response = await apiClient.get('/plans', {
    params: buildPlanQueryParams({
      branchCode: filters.branchCode,
      planType: filters.planType,
      search: filters.search,
    }),
    signal: options.signal,
  });
  return response.data;
}

export async function getPublicPlan(planCode, options = {}) {
  const response = await apiClient.get(`/plans/${encodeURIComponent(planCode)}`, {
    signal: options.signal,
  });
  return response.data;
}

export async function listAdminPlans(filters = {}, options = {}) {
  const response = await apiClient.get('/admin/plans', {
    params: buildPlanQueryParams(filters),
    signal: options.signal,
  });
  return response.data;
}

export async function getAdminPlan(planCode, options = {}) {
  const response = await apiClient.get(`/admin/plans/${encodeURIComponent(planCode)}`, {
    signal: options.signal,
  });
  return response.data;
}

export async function createPlan(payload) {
  const response = await apiClient.post('/admin/plans', payload);
  return response.data;
}

export async function updatePlan(planCode, payload) {
  const response = await apiClient.put(`/admin/plans/${encodeURIComponent(planCode)}`, payload);
  return response.data;
}

export async function updatePlanStatus(planCode, status) {
  const response = await apiClient.patch(
    `/admin/plans/${encodeURIComponent(planCode)}/status`,
    { status }
  );
  return response.data;
}

export async function deletePlan(planCode) {
  await apiClient.delete(`/admin/plans/${encodeURIComponent(planCode)}`);
}
