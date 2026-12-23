import { useCallback, useEffect, useRef, useState } from 'react';
import { listBranches } from '../../api/masterDataApi';
import {
  createPlan,
  deletePlan,
  listAdminPlans,
  updatePlan,
  updatePlanStatus,
} from '../../api/planApi';
import AlertBanner from '../../components/ui/AlertBanner';
import ConfirmModal from '../../components/ui/ConfirmModal';
import FormField from '../../components/ui/FormField';
import {
  compareDecimalStrings,
  formatCurrencyInr,
  formatPercentString,
  isValidDecimal,
  normalizeDecimalString,
} from '../../utils/decimal';
import { getLocalIsoDate } from '../../utils/localDate';

const PLAN_TYPE_OPTIONS = [
  { value: 'RD', label: 'RD — Recurring Deposit' },
  { value: 'FD', label: 'FD — Fixed Deposit' },
  { value: 'MIS', label: 'MIS — Monthly Income' },
  { value: 'ENDOWMENT', label: 'ENDOWMENT — Life Endowment' },
];

const PLAN_TYPE_BADGE = {
  RD: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  FD: 'bg-sky-50 text-sky-700 ring-sky-200',
  MIS: 'bg-amber-50 text-amber-800 ring-amber-200',
  ENDOWMENT: 'bg-violet-50 text-violet-700 ring-violet-200',
};

const VALID_PLAN_TYPES = new Set(['RD', 'FD', 'MIS', 'ENDOWMENT']);
const VALID_STATUSES = new Set(['Active', 'Inactive']);

function createEmptyForm(defaultBranchCode = '') {
  return {
    planCode: '',
    planName: '',
    planType: 'RD',
    policyPeriod: '',
    interestRate: '',
    totalAmt: '',
    returnAmt: '',
    createdDate: getLocalIsoDate(),
    details: '',
    branchCode: defaultBranchCode,
    status: 'Active',
  };
}

function validatePlanForm(form, isEditing) {
  const errors = {};

  if (!isEditing) {
    const code = form.planCode.trim();
    if (!code) {
      errors.planCode = 'Plan code is required.';
    } else if (!/^[A-Za-z0-9]{2,12}$/.test(code)) {
      errors.planCode = 'Plan code must be 2 to 12 alphanumeric characters.';
    }
  }

  const name = form.planName.trim();
  if (!name) {
    errors.planName = 'Plan name is required.';
  } else if (name.length < 2 || name.length > 60) {
    errors.planName = 'Plan name must be between 2 and 60 characters.';
  }

  if (!VALID_PLAN_TYPES.has(form.planType)) {
    errors.planType = 'Please select a valid plan type.';
  }

  if (!form.branchCode.trim()) {
    errors.branchCode = 'Please select a branch.';
  }

  const periodStr = String(form.policyPeriod).trim();
  if (!periodStr) {
    errors.policyPeriod = 'Policy period is required.';
  } else if (!/^\d+$/.test(periodStr)) {
    errors.policyPeriod = 'Policy period must be a whole number of years (1 to 50).';
  } else {
    const periodVal = parseInt(periodStr, 10);
    if (periodVal < 1 || periodVal > 50) {
      errors.policyPeriod = 'Policy period must be between 1 and 50 years.';
    }
  }

  const rateStr = String(form.interestRate).trim();
  if (!rateStr) {
    errors.interestRate = 'Interest rate is required.';
  } else if (!isValidDecimal(rateStr, { maxIntegerDigits: 2, maxFractionDigits: 2, allowZero: true })) {
    errors.interestRate = 'Interest rate must be between 0.00 and 99.99 with at most 2 decimal places.';
  } else if (compareDecimalStrings(rateStr, '99.99') > 0) {
    errors.interestRate = 'Interest rate must be between 0.00 and 99.99.';
  }

  const totalStr = String(form.totalAmt).trim();
  const totalValid =
    Boolean(totalStr) &&
    isValidDecimal(totalStr, { maxIntegerDigits: 10, maxFractionDigits: 2, allowZero: false });
  if (!totalStr) {
    errors.totalAmt = 'Total amount is required.';
  } else if (!totalValid) {
    errors.totalAmt = 'Total amount must be greater than 0.00 with at most 2 decimal places.';
  }

  const returnStr = String(form.returnAmt).trim();
  const returnValid =
    Boolean(returnStr) &&
    isValidDecimal(returnStr, { maxIntegerDigits: 10, maxFractionDigits: 2, allowZero: false });
  if (!returnStr) {
    errors.returnAmt = 'Return amount is required.';
  } else if (!returnValid) {
    errors.returnAmt = 'Return amount must be greater than 0.00 with at most 2 decimal places.';
  } else if (totalValid && compareDecimalStrings(returnStr, totalStr) < 0) {
    errors.returnAmt = 'Return amount must be greater than or equal to total amount.';
  }

  if (!form.createdDate) {
    errors.createdDate = 'Launch date is required.';
  }

  const details = form.details.trim();
  if (!details) {
    errors.details = 'Plan details are required.';
  } else if (details.length < 5 || details.length > 250) {
    errors.details = 'Plan details must be between 5 and 250 characters.';
  }

  if (!VALID_STATUSES.has(form.status)) {
    errors.status = 'Status must be Active or Inactive.';
  }

  return errors;
}

export default function AdminPlansPage() {
  const [branches, setBranches] = useState([]);
  const [plans, setPlans] = useState([]);

  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingCode, setEditingCode] = useState(null);
  const [form, setForm] = useState(() => createEmptyForm());
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [togglingCode, setTogglingCode] = useState(null);
  const [confirmDeletePlan, setConfirmDeletePlan] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const plansAbortRef = useRef(null);
  const plansSeqRef = useRef(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadBranchOptions() {
      try {
        const data = await listBranches('', { signal: controller.signal });
        if (active) {
          setBranches(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        if (err?.isCanceled) return;
        if (active) {
          setPageError((prev) => prev || err?.message || 'Unable to load branches.');
        }
      }
    }

    loadBranchOptions();
    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const loadPlans = useCallback(async (filters) => {
    if (plansAbortRef.current) {
      plansAbortRef.current.abort();
    }
    const controller = new AbortController();
    plansAbortRef.current = controller;
    const seq = ++plansSeqRef.current;

    setLoading(true);
    setPageError('');
    try {
      const data = await listAdminPlans(filters, { signal: controller.signal });
      if (seq === plansSeqRef.current) {
        setPlans(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      if (err?.isCanceled) return;
      if (seq === plansSeqRef.current) {
        setPageError(err?.message || 'Unable to load insurance plans.');
      }
    } finally {
      if (seq === plansSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadPlans({
      branchCode: branchFilter,
      planType: typeFilter,
      status: statusFilter,
      search: appliedSearch,
    });
    return () => {
      if (plansAbortRef.current) {
        plansAbortRef.current.abort();
      }
    };
  }, [branchFilter, typeFilter, statusFilter, appliedSearch, loadPlans]);

  function currentFilters() {
    return {
      branchCode: branchFilter,
      planType: typeFilter,
      status: statusFilter,
      search: appliedSearch,
    };
  }

  function handleSearchSubmit(event) {
    event.preventDefault();
    const nextSearch = searchInput.trim();
    if (nextSearch === appliedSearch) {
      loadPlans({ ...currentFilters(), search: nextSearch });
    } else {
      setAppliedSearch(nextSearch);
    }
  }

  function handleClearFilters() {
    setSearchInput('');
    setAppliedSearch('');
    setBranchFilter('');
    setTypeFilter('');
    setStatusFilter('');
  }

  function openCreateForm() {
    setConfirmDeletePlan(null);
    setEditingCode(null);
    setForm(createEmptyForm(branchFilter || branches[0]?.branchCode || ''));
    setFieldErrors({});
    setFormError('');
    setSuccessMessage('');
    setFormOpen(true);
  }

  function openEditForm(plan) {
    setConfirmDeletePlan(null);
    setEditingCode(plan.planCode);
    setForm({
      planCode: plan.planCode,
      planName: plan.planName || '',
      planType: plan.planType || 'RD',
      policyPeriod: plan.policyPeriod !== null && plan.policyPeriod !== undefined ? String(plan.policyPeriod) : '',
      interestRate: normalizeDecimalString(plan.interestRate, 2) || '',
      totalAmt: normalizeDecimalString(plan.totalAmt, 2) || '',
      returnAmt: normalizeDecimalString(plan.returnAmt, 2) || '',
      createdDate: plan.createdDate || '',
      details: plan.details || '',
      branchCode: plan.branchCode || '',
      status: plan.status || 'Active',
    });
    setFieldErrors({});
    setFormError('');
    setSuccessMessage('');
    setFormOpen(true);
  }

  function closeForm() {
    if (saving) return;
    setFormOpen(false);
    setEditingCode(null);
    setFieldErrors({});
    setFormError('');
  }

  function openDeleteModal(plan) {
    setFormOpen(false);
    setEditingCode(null);
    setPageError('');
    setSuccessMessage('');
    setConfirmDeletePlan(plan);
  }

  function handleFieldChange(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  async function handleFormSubmit(event) {
    event.preventDefault();
    if (saving) return;
    setFormError('');
    setSuccessMessage('');

    const isEditing = Boolean(editingCode);
    const errors = validatePlanForm(form, isEditing);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        planName: form.planName.trim(),
        planType: form.planType,
        policyPeriod: parseInt(String(form.policyPeriod).trim(), 10),
        interestRate: normalizeDecimalString(form.interestRate, 2),
        totalAmt: normalizeDecimalString(form.totalAmt, 2),
        returnAmt: normalizeDecimalString(form.returnAmt, 2),
        createdDate: form.createdDate,
        details: form.details.trim(),
        branchCode: form.branchCode.trim().toUpperCase(),
        status: form.status,
      };

      if (isEditing) {
        const updated = await updatePlan(editingCode, payload);
        setSuccessMessage(`Plan ${updated.planCode} updated successfully.`);
      } else {
        const created = await createPlan({
          planCode: form.planCode.trim().toUpperCase(),
          ...payload,
        });
        setSuccessMessage(`Plan ${created.planCode} created successfully.`);
      }

      setFormOpen(false);
      setEditingCode(null);
      setFieldErrors({});
      setFormError('');
      await loadPlans(currentFilters());
    } catch (err) {
      if (err?.fieldErrors) {
        setFieldErrors(err.fieldErrors);
      }
      setFormError(err?.message || 'Unable to save insurance plan.');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleStatus(plan) {
    if (togglingCode) return;
    const nextStatus = plan.status === 'Active' ? 'Inactive' : 'Active';
    setTogglingCode(plan.planCode);
    setPageError('');
    setSuccessMessage('');
    try {
      const updated = await updatePlanStatus(plan.planCode, nextStatus);
      setSuccessMessage(`Plan ${updated.planCode} marked ${updated.status}.`);
      await loadPlans(currentFilters());
    } catch (err) {
      setPageError(err?.message || `Unable to update status for plan ${plan.planCode}.`);
    } finally {
      setTogglingCode(null);
    }
  }

  async function handleConfirmDelete() {
    if (!confirmDeletePlan || deleting) return;
    setDeleting(true);
    setPageError('');
    setSuccessMessage('');
    try {
      await deletePlan(confirmDeletePlan.planCode);
      setSuccessMessage(`Plan ${confirmDeletePlan.planCode} deleted successfully.`);
      setConfirmDeletePlan(null);
      await loadPlans(currentFilters());
    } catch (err) {
      setPageError(err?.message || 'Unable to delete plan.');
      setConfirmDeletePlan(null);
    } finally {
      setDeleting(false);
    }
  }

  const hasActiveFilters = Boolean(searchInput || appliedSearch || branchFilter || typeFilter || statusFilter);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Insurance &amp; Investment Plans
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Manage RD, FD, MIS, and Endowment plans with exact 2-decimal amounts and Active/Inactive public catalog visibility.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateForm}
            disabled={branches.length === 0}
            className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
          >
            + Add Plan
          </button>
        </div>

        <form onSubmit={handleSearchSubmit} className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="sm:col-span-2">
            <label htmlFor="plan-search" className="sr-only">
              Search plans
            </label>
            <div className="flex gap-2">
              <input
                id="plan-search"
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by code, name, or details..."
                maxLength={60}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
              <button
                type="submit"
                className="shrink-0 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Search
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="plan-branch-filter" className="sr-only">
              Filter by Branch
            </label>
            <select
              id="plan-branch-filter"
              aria-label="Filter by Branch"
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            >
              <option value="">All Branches</option>
              {branches.map((branch) => (
                <option key={branch.branchCode} value={branch.branchCode}>
                  {branch.branchCode} — {branch.branchName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="plan-type-filter" className="sr-only">
              Filter by Plan Type
            </label>
            <select
              id="plan-type-filter"
              aria-label="Filter by Plan Type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            >
              <option value="">All Plan Types</option>
              {PLAN_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.value}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="plan-status-filter" className="sr-only">
              Filter by Status
            </label>
            <select
              id="plan-status-filter"
              aria-label="Filter by Status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            >
              <option value="">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="shrink-0 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-500 hover:text-slate-700"
              >
                Clear
              </button>
            )}
          </div>
        </form>

        <AlertBanner variant="success" message={successMessage} className="mt-4" />
        <AlertBanner variant="error" message={pageError} className="mt-4" />
      </section>

      {formOpen && (
        <section className="rounded-2xl border border-indigo-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">
              {editingCode ? `Edit Plan ${editingCode}` : 'Create New Plan'}
            </h2>
            <button
              type="button"
              onClick={closeForm}
              disabled={saving}
              className="text-sm font-medium text-slate-500 hover:text-slate-700 disabled:opacity-50"
            >
              Cancel
            </button>
          </div>

          <AlertBanner variant="error" message={formError} className="mb-4" />

          <form onSubmit={handleFormSubmit} noValidate className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <FormField id="planCode" label="Plan Code" required error={fieldErrors.planCode}>
              <input
                type="text"
                value={form.planCode}
                disabled={Boolean(editingCode)}
                onChange={(e) => handleFieldChange('planCode', e.target.value)}
                placeholder="e.g. RD002"
                maxLength={12}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono uppercase disabled:bg-slate-100 disabled:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </FormField>

            <FormField
              id="planName"
              label="Plan Name"
              required
              error={fieldErrors.planName}
              className="lg:col-span-2"
            >
              <input
                type="text"
                value={form.planName}
                onChange={(e) => handleFieldChange('planName', e.target.value)}
                placeholder="e.g. Secure Future Recurring Deposit"
                maxLength={60}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </FormField>

            <FormField id="planType" label="Plan Type" required error={fieldErrors.planType}>
              <select
                value={form.planType}
                onChange={(e) => handleFieldChange('planType', e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              >
                {PLAN_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField id="plan-branchCode" label="Branch" required error={fieldErrors.branchCode}>
              <select
                value={form.branchCode}
                onChange={(e) => handleFieldChange('branchCode', e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              >
                <option value="">Select branch</option>
                {branches.map((branch) => (
                  <option key={branch.branchCode} value={branch.branchCode}>
                    {branch.branchCode} — {branch.branchName}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField id="plan-status" label="Status" required error={fieldErrors.status}>
              <select
                value={form.status}
                onChange={(e) => handleFieldChange('status', e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </FormField>

            <FormField
              id="policyPeriod"
              label="Policy Period (Years)"
              required
              error={fieldErrors.policyPeriod}
            >
              <input
                type="text"
                inputMode="numeric"
                value={form.policyPeriod}
                onChange={(e) => handleFieldChange('policyPeriod', e.target.value)}
                placeholder="1 to 50"
                maxLength={2}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </FormField>

            <FormField
              id="interestRate"
              label="Interest Rate (%)"
              required
              error={fieldErrors.interestRate}
            >
              <input
                type="text"
                inputMode="decimal"
                value={form.interestRate}
                onChange={(e) => handleFieldChange('interestRate', e.target.value)}
                placeholder="e.g. 8.50"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </FormField>

            <FormField
              id="createdDate"
              label="Launch Date"
              required
              error={fieldErrors.createdDate}
            >
              <input
                type="date"
                value={form.createdDate}
                onChange={(e) => handleFieldChange('createdDate', e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </FormField>

            <FormField
              id="totalAmt"
              label="Total Amount (INR)"
              required
              error={fieldErrors.totalAmt}
            >
              <input
                type="text"
                inputMode="decimal"
                value={form.totalAmt}
                onChange={(e) => handleFieldChange('totalAmt', e.target.value)}
                placeholder="e.g. 60000.00"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </FormField>

            <FormField
              id="returnAmt"
              label="Expected Return Amount (INR)"
              required
              error={fieldErrors.returnAmt || fieldErrors.returnAmtValid}
            >
              <input
                type="text"
                inputMode="decimal"
                value={form.returnAmt}
                onChange={(e) => handleFieldChange('returnAmt', e.target.value)}
                placeholder="e.g. 74500.00"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </FormField>

            <FormField
              id="details"
              label="Plan Details & Terms"
              required
              error={fieldErrors.details}
              className="sm:col-span-2 lg:col-span-3"
            >
              <textarea
                rows={3}
                value={form.details}
                onChange={(e) => handleFieldChange('details', e.target.value)}
                placeholder="Describe installment schedule, maturity rules, and eligibility notes..."
                maxLength={250}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </FormField>

            <div className="flex items-center justify-end gap-2 sm:col-span-2 lg:col-span-3">
              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
              >
                {saving ? 'Saving...' : editingCode ? 'Save Changes' : 'Create Plan'}
              </button>
            </div>
          </form>
        </section>
      )}

      <ConfirmModal
        open={Boolean(confirmDeletePlan)}
        title={confirmDeletePlan ? `Delete Plan ${confirmDeletePlan.planCode}?` : 'Delete Plan?'}
        description="Unreferenced plans will be permanently deleted. Plans linked to policy enrollments or collections cannot be deleted—mark them Inactive instead."
        confirmLabel="Confirm Delete"
        busyLabel="Deleting..."
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDeletePlan(null)}
      />

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Code
                </th>
                <th scope="col" className="px-4 py-3">
                  Plan Name
                </th>
                <th scope="col" className="px-4 py-3">
                  Type
                </th>
                <th scope="col" className="px-4 py-3">
                  Branch
                </th>
                <th scope="col" className="px-4 py-3">
                  Term
                </th>
                <th scope="col" className="px-4 py-3">
                  Rate
                </th>
                <th scope="col" className="px-4 py-3">
                  Total Amt
                </th>
                <th scope="col" className="px-4 py-3">
                  Return Amt
                </th>
                <th scope="col" className="px-4 py-3">
                  Status
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-sm text-slate-500">
                    <span role="status">Loading plans...</span>
                  </td>
                </tr>
              ) : plans.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-sm text-slate-500">
                    No insurance plans match the current filter criteria.
                  </td>
                </tr>
              ) : (
                plans.map((plan) => {
                  const isActive = plan.status === 'Active';
                  const isToggling = togglingCode === plan.planCode;
                  return (
                    <tr key={plan.planCode} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-indigo-700">
                        {plan.planCode}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{plan.planName}</p>
                        <p className="max-w-xs truncate text-xs text-slate-500" title={plan.details}>
                          {plan.details}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-md px-2 py-0.5 font-mono text-xs font-semibold ring-1 ring-inset ${
                            PLAN_TYPE_BADGE[plan.planType] || 'bg-slate-100 text-slate-700 ring-slate-200'
                          }`}
                        >
                          {plan.planType}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">
                        <span className="font-mono font-semibold text-slate-900">
                          {plan.branchCode}
                        </span>
                        {plan.branchName ? (
                          <span className="block text-[11px] text-slate-500">{plan.branchName}</span>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-700">
                        {plan.policyPeriod} {plan.policyPeriod === 1 ? 'yr' : 'yrs'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-sm font-semibold text-emerald-700">
                        {formatPercentString(plan.interestRate)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-sm text-slate-900">
                        {formatCurrencyInr(plan.totalAmt)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-sm font-medium text-slate-900">
                        {formatCurrencyInr(plan.returnAmt)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                            isActive
                              ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                              : 'bg-slate-100 text-slate-600 ring-slate-200'
                          }`}
                        >
                          {plan.status}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={Boolean(togglingCode)}
                            onClick={() => handleToggleStatus(plan)}
                            aria-label={`${isActive ? 'Deactivate' : 'Activate'} plan ${plan.planCode}`}
                            className={`rounded-md border px-2.5 py-1 text-xs font-medium transition disabled:opacity-50 ${
                              isActive
                                ? 'border-amber-200 text-amber-800 hover:bg-amber-50'
                                : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                            }`}
                          >
                            {isToggling ? '...' : isActive ? 'Deactivate' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditForm(plan)}
                            aria-label={`Edit plan ${plan.planCode}`}
                            className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => openDeleteModal(plan)}
                            aria-label={`Delete plan ${plan.planCode}`}
                            className="rounded-md border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
