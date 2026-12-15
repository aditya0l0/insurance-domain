import { useCallback, useEffect, useState } from 'react';
import {
  createWing,
  deleteWing,
  listBranches,
  listWings,
  updateWing,
} from '../../api/masterDataApi';

function validateWingForm(form) {
  const errors = {};
  if (!form.branchCode.trim()) {
    errors.branchCode = 'Please select a branch.';
  }
  const wing = form.wing.trim();
  if (!wing) {
    errors.wing = 'Wing code is required.';
  } else if (!/^[A-Za-z0-9]{1,4}$/.test(wing)) {
    errors.wing = 'Wing code must be 1 to 4 alphanumeric characters.';
  }
  return errors;
}

export default function AdminWingsPage() {
  const [branches, setBranches] = useState([]);
  const [wings, setWings] = useState([]);
  const [branchFilter, setBranchFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingWingId, setEditingWingId] = useState(null);
  const [form, setForm] = useState({ branchCode: '', wing: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [confirmDeleteWing, setConfirmDeleteWing] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async (selectedBranch = '') => {
    setLoading(true);
    setPageError('');
    try {
      const [branchData, wingData] = await Promise.all([
        listBranches(),
        listWings(selectedBranch),
      ]);
      setBranches(Array.isArray(branchData) ? branchData : []);
      setWings(Array.isArray(wingData) ? wingData : []);
    } catch (err) {
      setPageError(err?.message || 'Unable to load wings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData(branchFilter);
  }, [branchFilter, loadData]);

  function openCreateForm() {
    setEditingWingId(null);
    setForm({
      branchCode: branchFilter || branches[0]?.branchCode || '',
      wing: '',
    });
    setFieldErrors({});
    setFormError('');
    setSuccessMessage('');
    setFormOpen(true);
  }

  function openEditForm(item) {
    setEditingWingId(item.wingId);
    setForm({
      branchCode: item.branchCode,
      wing: item.wing,
    });
    setFieldErrors({});
    setFormError('');
    setSuccessMessage('');
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setEditingWingId(null);
    setFieldErrors({});
    setFormError('');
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

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');
    setSuccessMessage('');

    const errors = validateWingForm(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        branchCode: form.branchCode.trim().toUpperCase(),
        wing: form.wing.trim().toUpperCase(),
      };

      if (editingWingId) {
        const updated = await updateWing(editingWingId, payload);
        setSuccessMessage(
          `Wing ${updated.wing} on branch ${updated.branchCode} updated successfully.`
        );
      } else {
        const created = await createWing(payload);
        setSuccessMessage(
          `Wing ${created.wing} created for branch ${created.branchCode}.`
        );
      }

      closeForm();
      await loadData(branchFilter);
    } catch (err) {
      if (err?.fieldErrors) {
        setFieldErrors(err.fieldErrors);
      }
      setFormError(err?.message || 'Unable to save wing.');
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!confirmDeleteWing) return;
    setDeleting(true);
    setPageError('');
    setSuccessMessage('');
    try {
      await deleteWing(confirmDeleteWing.wingId);
      setSuccessMessage(
        `Wing ${confirmDeleteWing.wing} (${confirmDeleteWing.branchCode}) deleted successfully.`
      );
      setConfirmDeleteWing(null);
      await loadData(branchFilter);
    } catch (err) {
      setPageError(err?.message || 'Unable to delete wing.');
      setConfirmDeleteWing(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Wing Master</h1>
            <p className="mt-1 text-sm text-slate-600">
              Configure MLM business wings per branch. Multiple branches may share wing codes (e.g., A, B).
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateForm}
            disabled={branches.length === 0}
            className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
          >
            + Add Wing
          </button>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <label htmlFor="wing-branch-filter" className="text-sm font-medium text-slate-700">
            Filter by Branch
          </label>
          <select
            id="wing-branch-filter"
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          >
            <option value="">All Branches</option>
            {branches.map((branch) => (
              <option key={branch.branchCode} value={branch.branchCode}>
                {branch.branchCode} — {branch.branchName}
              </option>
            ))}
          </select>
        </div>

        {successMessage && (
          <div
            role="status"
            className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          >
            {successMessage}
          </div>
        )}

        {pageError && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            {pageError}
          </div>
        )}
      </section>

      {formOpen && (
        <section className="rounded-2xl border border-indigo-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">
              {editingWingId ? 'Edit Wing' : 'Create New Wing'}
            </h2>
            <button
              type="button"
              onClick={closeForm}
              className="text-sm font-medium text-slate-500 hover:text-slate-700"
            >
              Cancel
            </button>
          </div>

          {formError && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
            >
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="wing-branchCode" className="block text-sm font-medium text-slate-700">
                Branch
              </label>
              <select
                id="wing-branchCode"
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
              {fieldErrors.branchCode && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.branchCode}</p>
              )}
            </div>

            <div>
              <label htmlFor="wing-code" className="block text-sm font-medium text-slate-700">
                Wing Code (1–4 characters)
              </label>
              <input
                id="wing-code"
                type="text"
                value={form.wing}
                onChange={(e) => handleFieldChange('wing', e.target.value)}
                placeholder="e.g. A, B, C1"
                maxLength={4}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
              {fieldErrors.wing && <p className="mt-1 text-xs text-rose-600">{fieldErrors.wing}</p>}
            </div>

            <div className="flex items-center justify-end gap-2 sm:col-span-2">
              <button
                type="button"
                onClick={closeForm}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
              >
                {saving ? 'Saving...' : editingWingId ? 'Save Changes' : 'Create Wing'}
              </button>
            </div>
          </form>
        </section>
      )}

      {confirmDeleteWing && (
        <section
          role="dialog"
          aria-modal="true"
          aria-label="Confirm wing deletion"
          className="rounded-2xl border border-rose-200 bg-rose-50/70 p-5 shadow-sm"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-rose-900">
                Delete Wing {confirmDeleteWing.wing} on {confirmDeleteWing.branchCode}?
              </h2>
              <p className="mt-1 text-xs text-rose-700">
                This action permanently removes the wing mapping if it is unused.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteWing(null)}
                disabled={deleting}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {deleting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </section>
      )}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Wing ID</th>
                <th className="px-4 py-3">Branch Code</th>
                <th className="px-4 py-3">Branch Name</th>
                <th className="px-4 py-3">Wing</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-sm text-slate-500">
                    Loading wings...
                  </td>
                </tr>
              ) : wings.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-sm text-slate-500">
                    No wings found for the selected filter.
                  </td>
                </tr>
              ) : (
                wings.map((item) => (
                  <tr key={item.wingId} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-500">
                      #{item.wingId}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-indigo-700">
                      {item.branchCode}
                    </td>
                    <td className="px-4 py-3 text-slate-800">{item.branchName}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="inline-flex items-center rounded-md bg-indigo-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200">
                        {item.wing}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditForm(item)}
                          className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPageError('');
                            setSuccessMessage('');
                            setConfirmDeleteWing(item);
                          }}
                          className="rounded-md border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
